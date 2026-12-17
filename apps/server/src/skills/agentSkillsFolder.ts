import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

/** The folder many agents read user skills from (agentskills.io). */
export const agentSkillsDirectory = (path: Path.Path, home: string) =>
  path.join(home, ".agents", "skills");

/**
 * Claude Code loads `.claude/skills` from each extra directory but never reads
 * `~/.agents/skills`, so this folder holds a link from one to the other. Returns
 * the folder to add, or nothing when the link cannot be made.
 */
export const ensureClaudeAgentSkillsLink = Effect.fn("AgentSkills.ensureClaudeAgentSkillsLink")(
  function* (baseDir: string) {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const root = path.join(baseDir, "claude-agent-skills");
    const link = path.join(root, ".claude", "skills");
    const target = agentSkillsDirectory(path, yield* HostProcess.HomeDirectory);
    const current = yield* fileSystem.readLink(link).pipe(Effect.option);
    if (Option.contains(current, target)) return Option.some(root);
    yield* fileSystem.makeDirectory(path.dirname(link), { recursive: true });
    if (Option.isSome(current)) yield* fileSystem.remove(link);
    // The target may not exist yet; Claude Code then finds no skills there.
    yield* fileSystem.symlink(target, link);
    return Option.some(root);
  },
  Effect.orElseSucceed(() => Option.none<string>()),
);
