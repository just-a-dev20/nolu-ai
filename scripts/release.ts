#!/usr/bin/env node
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { compareSemverVersions, parseSemver } from "@t3tools/shared/semver";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { Argument, Command, Flag } from "effect/cli";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import desktop from "../apps/desktop/package.json" with { type: "json" };

const repository = "just-a-dev20/nolu-ai";
const workflow = "nolu-release.yml";
const workflowUrl = `https://github.com/${repository}/actions/workflows/${workflow}`;
const stable = /^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/;

class ReleaseError extends Schema.TaggedError<ReleaseError>()("ReleaseError", {
  message: Schema.String,
}) {}

const run = Effect.fn("release.run")(function* (command: string, ...args: string[]) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const child = yield* spawner.spawn(ChildProcess.make(command, args, { stderr: "inherit" }));
  const stdout = yield* child.stdout.pipe(Stream.decodeText(), Stream.mkString);
  const code = yield* child.exitCode;
  if (Number(code) !== 0) {
    return yield* new ReleaseError({ message: `${command} ${args[0]} failed (${code}).` });
  }
  return stdout.trim();
});

export function resolveVersion(request: string, base: string) {
  const parsed = parseSemver(base);
  if (!parsed) return undefined;
  const { major, minor, patch } = parsed;
  switch (request) {
    case "major":
      return `${major + 1}.0.0`;
    case "minor":
      return `${major}.${minor + 1}.0`;
    case "patch":
      return `${major}.${minor}.${patch + 1}`;
    default:
      return request;
  }
}

export const release = Command.make(
  "release",
  {
    request: Argument.String("version").pipe(
      Argument.withDescription("patch, minor, major or X.Y.Z. Publishing requires X.Y.Z."),
      Argument.optional,
    ),
    mode: Flag.Literals("mode", ["plan", "build", "publish"]).pipe(
      Flag.withDefault("plan"),
      Flag.withDescription("Inspect only, build Actions artifacts, or publish a GitHub release."),
    ),
    mobile: Flag.Literals("mobile", ["none", "android", "ios", "both"]).pipe(
      Flag.withDefault("none"),
      Flag.withDescription("Include the Expo mobile client for the selected platforms."),
    ),
    json: Flag.Boolean("json").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Print a machine-readable plan."),
    ),
  },
  Effect.fn("release")(function* ({ request, mode, mobile, json }) {
    const requested = Option.getOrUndefined(request);
    if (mode === "publish" && (!requested || !stable.test(requested))) {
      return yield* new ReleaseError({
        message: "Expected X.Y.Z without a v prefix. Use an exact version to publish.",
      });
    }
    if (
      requested !== undefined &&
      !stable.test(requested) &&
      !["patch", "minor", "major"].includes(requested)
    ) {
      return yield* new ReleaseError({
        message: "Expected X.Y.Z without a v prefix. Use an exact version to publish.",
      });
    }
    const head = yield* run("git", "rev-parse", "HEAD");
    const branch = yield* run("git", "branch", "--show-current");
    const dirty = Boolean(yield* run("git", "status", "--porcelain"));
    const refs = yield* run("git", "ls-remote", "origin", "refs/heads/main", "refs/tags/v*");
    const lines = refs.split("\n");
    const main = lines.find((line) => line.endsWith("\trefs/heads/main"))?.split("\t")[0];
    const tags = lines.flatMap((line) => {
      const [sha, ref] = line.split("\trefs/tags/v");
      const version = ref?.replace(/\^\{\}$/, "");
      return version && stable.test(version) ? [{ sha, version }] : [];
    });
    const previous = tags
      .map((tag) => tag.version)
      .sort(compareSemverVersions)
      .at(-1);
    const version =
      requested === undefined && previous === undefined
        ? desktop.version
        : resolveVersion(requested ?? "patch", previous ?? desktop.version);
    if (
      !version ||
      !stable.test(version) ||
      version.split(".").some((part) => Number(part) > 65535)
    ) {
      return yield* new ReleaseError({
        message: "Expected three version numbers from 0 to 65535.",
      });
    }
    const blockers: string[] = [];
    if (dirty) blockers.push("Commit intended changes and use a clean checkout.");
    if (branch !== "main" || main !== head)
      blockers.push("Check out the current origin/main on main.");
    if (previous && compareSemverVersions(version, previous) <= 0)
      blockers.push(`Choose a version above ${previous}.`);
    if (tags.some((tag) => tag.sha === head)) {
      blockers.push("This commit already has a stable release tag.");
    }
    const plan = {
      repository,
      workflowUrl,
      mode,
      mobile,
      version,
      tag: `v${version}`,
      previous: previous ?? null,
      commit: head,
      blockers,
    };
    if (mode !== "plan" && blockers.length > 0) {
      return yield* new ReleaseError({ message: blockers.join(" ") });
    }
    const result =
      mode === "plan"
        ? undefined
        : yield* run(
            "gh",
            "workflow",
            "run",
            workflow,
            "--repo",
            repository,
            "--ref",
            "main",
            "-f",
            `version=${version}`,
            "-f",
            `commit=${head}`,
            "-f",
            `publish=${mode === "publish"}`,
            "-f",
            `mobile=${mobile}`,
          );
    if (json) {
      const encode = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
      return yield* Console.log(yield* encode({ ...plan, result }));
    }
    yield* Console.log(
      `${repository} · ${plan.tag} · ${head}\nPrevious release: ${previous ?? "none"}`,
    );
    if (mode !== "plan") {
      return yield* Console.log(result || workflowUrl);
    }
    if (mobile !== "none") {
      yield* Console.log(
        `Mobile: ${mobile}. Builds use preview apps. Publication requires Expo signing credentials.`,
      );
    }
    for (const blocker of blockers) yield* Console.log(`Blocked: ${blocker}`);
    if (!blockers.length) {
      const command = `pnpm release ${version}${mobile === "none" ? "" : ` --mobile ${mobile}`}`;
      yield* Console.log(`Build only: ${command} --mode build\nPublish: ${command} --mode publish`);
    }
  }),
).pipe(
  Command.withDescription(
    "Plan a Nolu AI release. Only --mode build and --mode publish start GitHub Actions.",
  ),
);

if (import.meta.main) {
  Command.run(release, { version: desktop.version }).pipe(
    Effect.catchTags({
      ReleaseError: (error) =>
        Console.error(error.message).pipe(
          Effect.andThen(Effect.sync(() => (process.exitCode = 1))),
        ),
    }),
    Effect.scoped,
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
