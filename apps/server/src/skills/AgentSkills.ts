/**
 * Skills agents save for later sessions, as standard SKILL.md folders in
 * `~/.agents/skills`. Codex, OpenCode, Pi, Cursor and fx read that folder
 * themselves; Claude Code reads it through `ensureClaudeAgentSkillsLink`.
 */
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";

import * as ProviderRegistry from "../provider/ProviderRegistry.ts";
import { agentSkillsDirectory } from "./agentSkillsFolder.ts";

// The agentskills.io limits for name and description.
export const AGENT_SKILL_NAME_MAX_LENGTH = 64;
export const AGENT_SKILL_DESCRIPTION_MAX_LENGTH = 1024;
// Every later session pays for a loaded skill, so keep one well below a long document.
export const AGENT_SKILL_INSTRUCTIONS_MAX_BYTES = 32 * 1024;
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKILL_FILE = "SKILL.md";
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const TOP_LEVEL_KEY = /^([^\s#:][^:]*):/;

export class AgentSkillsError extends Schema.TaggedError<AgentSkillsError>()("AgentSkillsError", {
  /** `invalid` is the caller's to fix; `unavailable` is the file system's. */
  reason: Schema.Literals(["invalid", "unavailable"]),
  message: Schema.String,
}) {}

export interface AgentSkillChange {
  readonly name: string;
  readonly path: string;
  readonly action: "created" | "updated" | "deleted";
}

export class AgentSkills extends Context.Service<
  AgentSkills,
  {
    readonly directory: string;
    /** Writes `<name>/SKILL.md`, replacing its description and instructions if it exists. */
    readonly save: (input: {
      readonly name: string;
      readonly description: string;
      readonly instructions: string;
    }) => Effect.Effect<AgentSkillChange, AgentSkillsError>;
    /** Removes the skill's folder with everything in it. */
    readonly remove: (name: string) => Effect.Effect<AgentSkillChange, AgentSkillsError>;
  }
>()("t3/skills/AgentSkills") {}

const invalid = (message: string) => new AgentSkillsError({ reason: "invalid", message });
const unavailable = () =>
  new AgentSkillsError({
    reason: "unavailable",
    message: "The skills folder could not be changed.",
  });

function validName(name: string): Effect.Effect<string, AgentSkillsError> {
  return SKILL_NAME.test(name) && name.length <= AGENT_SKILL_NAME_MAX_LENGTH
    ? Effect.succeed(name)
    : Effect.fail(
        invalid(
          `A skill name is up to ${AGENT_SKILL_NAME_MAX_LENGTH} lowercase letters, digits and single hyphens, like "weekly-report".`,
        ),
      );
}

/** Frontmatter lines other than `name` and `description`, so an update keeps a skill's other settings. */
function otherFrontmatterLines(existing: string): ReadonlyArray<string> {
  const body = FRONTMATTER.exec(existing)?.[1];
  if (body === undefined) return [];
  const kept: Array<string> = [];
  let skipping = false;
  for (const line of body.split(/\r?\n/)) {
    const key = TOP_LEVEL_KEY.exec(line)?.[1]?.trim();
    if (key !== undefined) skipping = key === "name" || key === "description";
    if (!skipping) kept.push(line);
  }
  return kept;
}

export function renderSkillFile(input: {
  readonly name: string;
  readonly description: string;
  readonly instructions: string;
  readonly existing?: string | undefined;
}): string {
  return [
    "---",
    `name: ${input.name}`,
    // A JSON string is a valid YAML double-quoted scalar.
    `description: ${JSON.stringify(input.description)}`,
    ...(input.existing === undefined ? [] : otherFrontmatterLines(input.existing)),
    "---",
    "",
    input.instructions,
    "",
  ].join("\n");
}

export const make = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = agentSkillsDirectory(path, yield* HostProcess.HomeDirectory);
  const registry = yield* Effect.serviceOption(ProviderRegistry.ProviderRegistry);
  const lock = yield* Semaphore.make(1);
  const io = <A, E>(effect: Effect.Effect<A, E>) => effect.pipe(Effect.mapError(unavailable));
  const lstatType = (target: string) =>
    fileSystem.lstat(target).pipe(
      Effect.map((info) => Option.some(info.type)),
      Effect.orElseSucceed(() => Option.none<string>()),
    );

  // Names are slugs, so the folder is a direct child; links could still lead elsewhere.
  const skillFolder = Effect.fn("AgentSkills.skillFolder")(function* (name: string) {
    const folder = path.join(directory, yield* validName(name));
    const folderType = yield* lstatType(folder);
    const fileType = yield* lstatType(path.join(folder, SKILL_FILE));
    if (
      Option.exists(folderType, (type) => type !== "Directory") ||
      Option.exists(fileType, (type) => type !== "File")
    ) {
      return yield* invalid(`"${name}" is not a plain skill folder, so Nolu AI leaves it alone.`);
    }
    if (Option.isSome(folderType)) {
      const [root, real] = yield* io(
        Effect.all([fileSystem.realPath(directory), fileSystem.realPath(folder)]),
      );
      if (path.dirname(real) !== root) {
        return yield* invalid(`"${name}" is outside the skills folder.`);
      }
    }
    return { folder, exists: Option.isSome(fileType) };
  });

  const refreshProviders = Option.match(registry, {
    onNone: () => Effect.void,
    onSome: (providers) =>
      providers.refresh().pipe(Effect.ignore, Effect.forkDetach, Effect.asVoid),
  });

  const save: AgentSkills["Service"]["save"] = Effect.fn("AgentSkills.save")(function* (input) {
    const description = input.description.replace(/\s+/g, " ").trim();
    const instructions = input.instructions.trim();
    if (!description || description.length > AGENT_SKILL_DESCRIPTION_MAX_LENGTH) {
      return yield* invalid(
        `Describe when to use the skill in 1 to ${AGENT_SKILL_DESCRIPTION_MAX_LENGTH} characters.`,
      );
    }
    if (!instructions) return yield* invalid("A skill needs instructions.");
    if (new TextEncoder().encode(instructions).byteLength > AGENT_SKILL_INSTRUCTIONS_MAX_BYTES) {
      return yield* invalid(
        `Instructions are limited to ${AGENT_SKILL_INSTRUCTIONS_MAX_BYTES / 1024} KiB. Keep the steps and leave out examples.`,
      );
    }
    const change = yield* lock.withPermit(
      Effect.gen(function* () {
        yield* io(fileSystem.makeDirectory(directory, { recursive: true }));
        const { folder, exists } = yield* skillFolder(input.name);
        const file = path.join(folder, SKILL_FILE);
        const existing = exists ? yield* io(fileSystem.readFileString(file)) : undefined;
        yield* io(fileSystem.makeDirectory(folder, { recursive: true }));
        // Write beside it and rename, so an agent never loads half a skill.
        const temporary = path.join(folder, `.${SKILL_FILE}.nolu-tmp`);
        yield* io(
          fileSystem.writeFileString(
            temporary,
            renderSkillFile({ name: input.name, description, instructions, existing }),
          ),
        );
        yield* io(fileSystem.rename(temporary, file));
        return { name: input.name, path: file, action: exists ? "updated" : "created" } as const;
      }),
    );
    yield* refreshProviders;
    return change;
  });

  const remove: AgentSkills["Service"]["remove"] = Effect.fn("AgentSkills.remove")(
    function* (name) {
      const change = yield* lock.withPermit(
        Effect.gen(function* () {
          const { folder, exists } = yield* skillFolder(name);
          if (!exists) return yield* invalid(`There is no skill named "${name}".`);
          yield* io(fileSystem.remove(folder, { recursive: true }));
          return { name, path: path.join(folder, SKILL_FILE), action: "deleted" } as const;
        }),
      );
      yield* refreshProviders;
      return change;
    },
  );

  return AgentSkills.of({ directory, save, remove });
});

export const layer = Layer.effect(AgentSkills, make);
