import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";

export const BuiltInTunnelMode = Schema.Literals(["off", "quick", "token"]);
export type BuiltInTunnelMode = typeof BuiltInTunnelMode.Type;

export const BuiltInTunnelPhase = Schema.Literals([
  "off",
  "installing",
  "starting",
  "running",
  "error",
]);
export type BuiltInTunnelPhase = typeof BuiltInTunnelPhase.Type;

export const BuiltInTunnelStatus = Schema.Struct({
  mode: BuiltInTunnelMode,
  phase: BuiltInTunnelPhase,
  /** Live HTTPS origin (`https://.../`) when connected; null while off, starting, or unknown. */
  publicUrl: Schema.NullOr(TrimmedNonEmptyString),
  /** Optional HTTPS URL configured for `token` mode; null for Quick Tunnel or auto-detected URLs. */
  configuredPublicUrl: Schema.NullOr(TrimmedNonEmptyString),
  /** Whether a Cloudflare Tunnel token is stored in this server's secret store. Never exposes the token. */
  hasSavedToken: Schema.Boolean,
  /** Active cloudflared transport protocol (`quic`, `http2`, ...), when known. */
  protocol: Schema.NullOr(TrimmedNonEmptyString),
  /** Installed `cloudflared` version when available. */
  binaryVersion: Schema.NullOr(TrimmedNonEmptyString),
  /** Running `cloudflared` process ID when active. */
  pid: Schema.NullOr(Schema.Number),
  /** Last user-facing failure reason when phase is `error` or startup failed. */
  error: Schema.NullOr(TrimmedNonEmptyString),
});
export type BuiltInTunnelStatus = typeof BuiltInTunnelStatus.Type;

export const BuiltInTunnelConfigureInput = Schema.Struct({
  mode: BuiltInTunnelMode,
  /** New Cloudflare Tunnel token for `token` mode; omit to reuse the saved token. */
  token: Schema.optionalKey(Schema.NullOr(Schema.String)),
  /** Optional public HTTPS URL for `token` mode; omit to keep current, pass null or empty string to auto-detect. */
  publicUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
  /** Remove any saved Cloudflare Tunnel token from the server's secret store. */
  clearSavedToken: Schema.optionalKey(Schema.Boolean),
});
export type BuiltInTunnelConfigureInput = typeof BuiltInTunnelConfigureInput.Type;

export const BuiltInTunnelErrorReason = Schema.Literals([
  "managed_by_policy",
  "invalid_configuration",
  "install_failed",
  "unsupported_platform",
  "start_failed",
]);
export type BuiltInTunnelErrorReason = typeof BuiltInTunnelErrorReason.Type;

export class BuiltInTunnelError extends Schema.TaggedError<BuiltInTunnelError>()(
  "BuiltInTunnelError",
  {
    reason: BuiltInTunnelErrorReason,
    message: Schema.String,
  },
) {}
