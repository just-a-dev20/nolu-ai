import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import * as AgentSkills from "./AgentSkills.ts";

const withSkills = Effect.fn(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const home = yield* fileSystem.makeTempDirectoryScoped({ prefix: "t3-agent-skills-" });
  const skills = yield* AgentSkills.make.pipe(
    Effect.provideService(HostProcess.HomeDirectory, home),
  );
  return { fileSystem, path, home, skills };
});

it.layer(NodeServices.layer)("AgentSkills", (it) => {
  it.effect("keeps every write inside the skills folder", () =>
    Effect.gen(function* () {
      const { fileSystem, path, home, skills } = yield* withSkills();
      const skill = { description: "Escape.", instructions: "Steps." };
      for (const name of ["../escape", "nested/skill", "Upper", "-lead", ".hidden", ""]) {
        const failure = yield* Effect.flip(skills.save({ name, ...skill }));
        assert.equal(failure.reason, "invalid", name);
      }
      assert.isFalse(yield* fileSystem.exists(path.join(home, ".agents", "escape")));

      // A linked folder could lead anywhere, so it is neither written nor deleted.
      const outside = path.join(home, "outside");
      yield* fileSystem.makeDirectory(outside);
      yield* fileSystem.writeFileString(path.join(outside, "SKILL.md"), "mine");
      yield* fileSystem.makeDirectory(skills.directory, { recursive: true });
      yield* fileSystem.symlink(outside, path.join(skills.directory, "linked"));
      assert.equal(
        (yield* Effect.flip(skills.save({ name: "linked", ...skill }))).reason,
        "invalid",
      );
      assert.equal((yield* Effect.flip(skills.remove("linked"))).reason, "invalid");
      assert.equal(yield* fileSystem.readFileString(path.join(outside, "SKILL.md")), "mine");
    }),
  );

  it.effect("updates a skill in place without losing its other files or settings", () =>
    Effect.gen(function* () {
      const { fileSystem, path, skills } = yield* withSkills();
      const created = yield* skills.save({
        name: "weekly-report",
        description: "Write the weekly report.",
        instructions: "1. Collect numbers.",
      });
      assert.equal(created.action, "created");
      assert.equal(created.path, path.join(skills.directory, "weekly-report", "SKILL.md"));

      // The user adds a setting and a script by hand.
      const original = yield* fileSystem.readFileString(created.path);
      yield* fileSystem.writeFileString(
        created.path,
        original.replace("\n---\n", "\ndisable-model-invocation: true\n---\n"),
      );
      const script = path.join(skills.directory, "weekly-report", "scripts", "fetch.sh");
      yield* fileSystem.makeDirectory(path.dirname(script), { recursive: true });
      yield* fileSystem.writeFileString(script, "echo hi");

      const updated = yield* skills.save({
        name: "weekly-report",
        description: 'Write the weekly report: "numbers" first.',
        instructions: "1. Collect numbers.\n2. Send it on Friday.",
      });
      assert.equal(updated.action, "updated");
      assert.equal(
        yield* fileSystem.readFileString(updated.path),
        [
          "---",
          "name: weekly-report",
          'description: "Write the weekly report: \\"numbers\\" first."',
          "disable-model-invocation: true",
          "---",
          "",
          "1. Collect numbers.\n2. Send it on Friday.",
          "",
        ].join("\n"),
      );
      assert.equal(yield* fileSystem.readFileString(script), "echo hi");

      assert.equal((yield* skills.remove("weekly-report")).action, "deleted");
      assert.isFalse(yield* fileSystem.exists(path.dirname(updated.path)));
    }),
  );
});
