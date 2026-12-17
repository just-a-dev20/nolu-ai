import { BuiltInTunnelMode } from "@t3tools/contracts";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as References from "effect/References";
import * as Schema from "effect/Schema";
import * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as GlobalFlag from "effect/cli/GlobalFlag";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as ServerConfig from "../config.ts";
import {
  BUILT_IN_TUNNEL_CONFIG_SECRET_KEY,
  BUILT_IN_TUNNEL_TOKEN_SECRET_KEY,
  normalizeBuiltInTunnelPublicUrl,
  normalizeBuiltInTunnelToken,
} from "../tunnel/BuiltInTunnel.ts";
import { authLocationFlags, type CliAuthLocationFlags, resolveCliAuthConfig } from "./config.ts";

const PersistedBuiltInTunnelConfig = Schema.Struct({
  mode: BuiltInTunnelMode,
  publicUrl: Schema.NullOr(Schema.String),
});
const decodePersistedConfig = Schema.decodeUnknownOption(
  Schema.fromJsonString(PersistedBuiltInTunnelConfig),
);
const encodePersistedConfig = Schema.encodeSync(
  Schema.fromJsonString(PersistedBuiltInTunnelConfig),
);
const encodeJson = (value: unknown): string => JSON.stringify(value, null, 2);

const jsonFlag = Flag.Boolean("json").pipe(
  Flag.withDescription("Emit JSON instead of human-readable output."),
  Flag.withDefault(false),
);

const modeFlag = Flag.Literals("mode", ["quick", "token"]).pipe(
  Flag.withDescription(
    "Tunnel mode: `quick` (free trycloudflare.com URL, no account) or `token` (Cloudflare Zero Trust Named Tunnel).",
  ),
  Flag.withDefault("quick" as const),
);

const tokenFlag = Flag.String("token").pipe(
  Flag.withDescription("Cloudflare Tunnel token (required for `--mode token` on first setup)."),
  Flag.optional,
);

const publicUrlFlag = Flag.String("url").pipe(
  Flag.withDescription(
    "Optional public https:// URL for `--mode token` (auto-detected if omitted).",
  ),
  Flag.optional,
);

const clearTokenFlag = Flag.Boolean("clear-token").pipe(
  Flag.withDescription("Also remove any saved Cloudflare Tunnel token."),
  Flag.withDefault(false),
);

const withSecretStore = Effect.fn("tunnel.withSecretStore")(function* <A, E>(
  flags: CliAuthLocationFlags,
  run: (secrets: ServerSecretStore.ServerSecretStore["Service"]) => Effect.Effect<A, E>,
  options?: { readonly quietLogs?: boolean },
) {
  const logLevel = yield* GlobalFlag.LogLevel;
  const config = yield* resolveCliAuthConfig(flags, logLevel, options);
  return yield* ServerSecretStore.ServerSecretStore.pipe(
    Effect.flatMap(run),
    Effect.provide(
      ServerSecretStore.layer.pipe(
        Layer.provide(ServerConfig.layer(config)),
        Layer.provide(
          Layer.succeed(References.MinimumLogLevel, options?.quietLogs ? "Error" : config.logLevel),
        ),
      ),
    ),
  );
});

const tunnelStatusCommand = Command.make("status", {
  ...authLocationFlags,
  json: jsonFlag,
}).pipe(
  Command.withDescription("Show the configured built-in Cloudflare Tunnel settings."),
  Command.withHandler(({ json, ...locationFlags }) =>
    withSecretStore(
      locationFlags,
      Effect.fn(function* (secrets) {
        const rawConfig = yield* secrets.get(BUILT_IN_TUNNEL_CONFIG_SECRET_KEY).pipe(
          Effect.map(
            Option.flatMap((bytes) => decodePersistedConfig(new TextDecoder().decode(bytes))),
          ),
          Effect.map(
            Option.getOrElse(() => ({ mode: "off" as const, publicUrl: null as string | null })),
          ),
          Effect.orElseSucceed(() => ({ mode: "off" as const, publicUrl: null as string | null })),
        );
        const hasSavedToken = yield* secrets.get(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY).pipe(
          Effect.map((value) => Option.isSome(value) && value.value.byteLength > 0),
          Effect.orElseSucceed(() => false),
        );
        const summary = {
          mode: rawConfig.mode,
          configuredPublicUrl: rawConfig.publicUrl,
          hasSavedToken,
        };
        if (json) {
          yield* Console.log(encodeJson(summary));
          return;
        }
        yield* Console.log(
          [
            `Built-in Cloudflare Tunnel: ${summary.mode}`,
            ...(summary.configuredPublicUrl
              ? [`Configured URL: ${summary.configuredPublicUrl}`]
              : []),
            `Saved token: ${summary.hasSavedToken ? "yes" : "no"}`,
          ].join("\n"),
        );
      }),
      { quietLogs: json },
    ),
  ),
);

const tunnelStartCommand = Command.make("start", {
  ...authLocationFlags,
  mode: modeFlag,
  token: tokenFlag,
  url: publicUrlFlag,
  json: jsonFlag,
}).pipe(
  Command.withDescription(
    "Configure the built-in Cloudflare Tunnel to run automatically whenever the Nolu server starts.",
  ),
  Command.withHandler(({ mode, token, url, json, ...locationFlags }) =>
    withSecretStore(
      locationFlags,
      Effect.fn(function* (secrets) {
        let hasSavedToken = yield* secrets.get(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY).pipe(
          Effect.map((value) => Option.isSome(value) && value.value.byteLength > 0),
          Effect.orElseSucceed(() => false),
        );
        if (Option.isSome(token)) {
          const normalized = normalizeBuiltInTunnelToken(token.value);
          if (normalized === null) {
            return yield* new CliError.UserError({
              cause: "Invalid Cloudflare Tunnel token.",
              userMessage: "Invalid Cloudflare Tunnel token format.",
            });
          }
          yield* secrets
            .set(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY, new TextEncoder().encode(normalized))
            .pipe(
              Effect.mapError(
                (cause) =>
                  new CliError.UserError({
                    cause,
                    userMessage: `Could not save tunnel token: ${cause.message}`,
                  }),
              ),
            );
          hasSavedToken = true;
        }
        if (mode === "token" && !hasSavedToken) {
          return yield* new CliError.UserError({
            cause: "Missing tunnel token",
            userMessage: "Pass `--token <token>` when configuring `--mode token`.",
          });
        }
        let configuredPublicUrl: string | null = null;
        if (Option.isSome(url)) {
          const normalized = normalizeBuiltInTunnelPublicUrl(url.value);
          if (normalized === null) {
            return yield* new CliError.UserError({
              cause: "Invalid public URL",
              userMessage:
                "`--url` must be a valid https:// origin (for example https://nolu.example.com).",
            });
          }
          configuredPublicUrl = normalized;
        }
        yield* secrets
          .set(
            BUILT_IN_TUNNEL_CONFIG_SECRET_KEY,
            new TextEncoder().encode(
              encodePersistedConfig({ mode, publicUrl: configuredPublicUrl }),
            ),
          )
          .pipe(
            Effect.mapError(
              (cause) =>
                new CliError.UserError({
                  cause,
                  userMessage: `Could not save tunnel configuration: ${cause.message}`,
                }),
            ),
          );
        const result = { mode, configuredPublicUrl, hasSavedToken };
        if (json) {
          yield* Console.log(encodeJson(result));
          return;
        }
        yield* Console.log(
          `Built-in Cloudflare Tunnel configured (${mode}). Start or restart Nolu AI, or toggle it live in Settings → Sharing & access.`,
        );
      }),
      { quietLogs: json },
    ),
  ),
);

const tunnelStopCommand = Command.make("stop", {
  ...authLocationFlags,
  clearToken: clearTokenFlag,
  json: jsonFlag,
}).pipe(
  Command.withDescription("Disable the built-in Cloudflare Tunnel."),
  Command.withHandler(({ clearToken, json, ...locationFlags }) =>
    withSecretStore(
      locationFlags,
      Effect.fn(function* (secrets) {
        if (clearToken) {
          yield* secrets.remove(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY).pipe(Effect.ignore);
        }
        yield* secrets
          .set(
            BUILT_IN_TUNNEL_CONFIG_SECRET_KEY,
            new TextEncoder().encode(encodePersistedConfig({ mode: "off", publicUrl: null })),
          )
          .pipe(
            Effect.mapError(
              (cause) =>
                new CliError.UserError({
                  cause,
                  userMessage: `Could not update tunnel configuration: ${cause.message}`,
                }),
            ),
          );
        if (json) {
          yield* Console.log(encodeJson({ mode: "off", clearedToken: clearToken }));
          return;
        }
        yield* Console.log("Built-in Cloudflare Tunnel disabled.");
      }),
      { quietLogs: json },
    ),
  ),
);

export const tunnelCommand = Command.make("tunnel").pipe(
  Command.withShortDescription("Manage the built-in Cloudflare Tunnel."),
  Command.withDescription(
    "Configure Nolu AI's built-in Cloudflare Tunnel so remote devices can connect over HTTPS without running a separate tunnel or occupying your OS VPN.",
  ),
  Command.withSubcommands([tunnelStatusCommand, tunnelStartCommand, tunnelStopCommand]),
);
