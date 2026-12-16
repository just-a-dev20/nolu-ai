#!/usr/bin/env node

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import sharp from "sharp";

import { BRAND_ASSET_PATHS } from "./lib/brand-assets.ts";

class AndroidIconRenderError extends Schema.TaggedError<AndroidIconRenderError>()(
  "AndroidIconRenderError",
  { cause: Schema.Defect() },
) {}

const exportAndroidIcons = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = path.resolve(import.meta.dirname, "..");
  const icon = yield* fs.readFileString(path.join(root, BRAND_ASSET_PATHS.appIconSvg));
  const mark = yield* fs.readFileString(path.join(root, BRAND_ASSET_PATHS.monochromeMarkSvg));
  const render = (svg: string, size: number) =>
    Effect.tryPromise({
      try: () => sharp(Buffer.from(svg), { density: 576 }).resize(size, size).png().toBuffer(),
      catch: (cause) => new AndroidIconRenderError({ cause }),
    });
  // Android masks the central 72dp of a 108dp canvas, so the 64-unit tile needs 16 units around it.
  const foreground = yield* render(
    icon.replace(/<rect[^>]*>/, "").replace("0 0 64 64", "-16 -16 96 96"),
    432,
  );
  const white = mark.replaceAll("currentColor", "#ffffff");
  // The same size as the colored mark, which fills three quarters of its tile.
  const mono = yield* render(white.replace("0 0 64 64", "-32 -32 128 128"), 432);
  const notification = yield* render(white, 96);
  const output = path.join(root, "apps/mobile/assets");
  yield* fs.writeFile(path.join(output, "android-icon-foreground.png"), foreground);
  yield* fs.writeFile(path.join(output, "android-icon-mark.png"), mono);
  yield* fs.writeFile(path.join(output, "android-notification-icon.png"), notification);
  yield* fs.writeFile(
    path.join(
      root,
      "apps/mobile-nitro/android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.png",
    ),
    foreground,
  );
});

if (import.meta.main) {
  exportAndroidIcons.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
}
