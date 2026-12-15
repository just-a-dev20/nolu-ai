import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import { isTailscaleIpv4Address } from "./tailscale.ts";

const NETBIRD_STATUS_TIMEOUT = Duration.millis(3_500);
const NETBIRD_KILL_GRACE = Duration.millis(500);

const netbirdCommandForPlatform = (platform: NodeJS.Platform): "netbird" | "netbird.exe" =>
  platform === "win32" ? "netbird.exe" : "netbird";

const NetbirdCommandContext = {
  executable: Schema.Literals(["netbird", "netbird.exe"]),
  subcommand: Schema.Literal("status"),
  argumentCount: Schema.Number,
};

export class NetbirdCommandSpawnError extends Schema.TaggedError<NetbirdCommandSpawnError>()(
  "NetbirdCommandSpawnError",
  {
    ...NetbirdCommandContext,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Failed to spawn netbird ${this.subcommand}.`;
  }
}

class NetbirdCommandOutputError extends Schema.TaggedError<NetbirdCommandOutputError>()(
  "NetbirdCommandOutputError",
  {
    ...NetbirdCommandContext,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Failed to read output from netbird ${this.subcommand}.`;
  }
}

export class NetbirdCommandExitError extends Schema.TaggedError<NetbirdCommandExitError>()(
  "NetbirdCommandExitError",
  {
    ...NetbirdCommandContext,
    exitCode: Schema.Number,
    stdoutLength: Schema.optional(Schema.Number),
    stderrLength: Schema.Number,
  },
) {
  override get message(): string {
    return `netbird ${this.subcommand} exited with code ${this.exitCode}.`;
  }
}

export class NetbirdCommandTimeoutError extends Schema.TaggedError<NetbirdCommandTimeoutError>()(
  "NetbirdCommandTimeoutError",
  {
    ...NetbirdCommandContext,
    timeoutMs: Schema.Number,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `netbird ${this.subcommand} timed out after ${this.timeoutMs}ms.`;
  }
}

export class NetbirdStatusParseError extends Schema.TaggedError<NetbirdStatusParseError>()(
  "NetbirdStatusParseError",
  { cause: Schema.Defect() },
) {
  override get message(): string {
    return "Failed to decode netbird status JSON.";
  }
}

const NetbirdPeerDetailJson = Schema.Struct({
  fqdn: Schema.optional(Schema.Unknown),
  netbirdIp: Schema.optional(Schema.Unknown),
  status: Schema.optional(Schema.Unknown),
  os: Schema.optional(Schema.Unknown),
});

const NetbirdStatusJson = Schema.Struct({
  management: Schema.optional(
    Schema.Struct({
      connected: Schema.optional(Schema.Unknown),
    }),
  ),
  signal: Schema.optional(
    Schema.Struct({
      connected: Schema.optional(Schema.Unknown),
    }),
  ),
  netbirdIp: Schema.optional(Schema.Unknown),
  fqdn: Schema.optional(Schema.Unknown),
  peers: Schema.optional(
    Schema.Struct({
      details: Schema.optional(Schema.Array(NetbirdPeerDetailJson)),
    }),
  ),
});

const decodeNetbirdStatusJson = Schema.decodeEffect(Schema.fromJsonString(NetbirdStatusJson));

export interface NetbirdPeer {
  readonly name: string;
  readonly fqdn: string | null;
  readonly ipv4Address: string | null;
  readonly online: boolean;
  readonly os: string | null;
}

export interface NetbirdStatus {
  readonly running: boolean;
  readonly fqdn: string | null;
  readonly ipv4Address: string | null;
  readonly peers: readonly NetbirdPeer[];
}

function normalizeNetbirdIpv4(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().split("/")[0]?.trim() ?? "";
  return isTailscaleIpv4Address(trimmed) ? trimmed : null;
}

function normalizeFqdn(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/\.$/u, "");
  return trimmed.length > 0 ? trimmed : null;
}

/** NetBird creates `wt0` (WireTrust) on Linux/macOS and `NetBird` on Windows, with a 100.64.0.0/10 IPv4. */
export function isNetbirdInterface(
  name: string,
  entries: ReadonlyArray<{
    readonly family?: string | number;
    readonly address: string;
    readonly internal?: boolean;
  }>,
): boolean {
  if (!/^(?:wt\d+|netbird(?:\d+)?)$/iu.test(name)) return false;
  return entries.some(
    (entry) =>
      entry.internal !== true &&
      (entry.family === "IPv4" || entry.family === 4) &&
      isTailscaleIpv4Address(entry.address),
  );
}

export const parseNetbirdStatus = (
  rawStatusJson: string,
): Effect.Effect<NetbirdStatus, NetbirdStatusParseError> =>
  decodeNetbirdStatusJson(rawStatusJson).pipe(
    Effect.mapError((cause) => new NetbirdStatusParseError({ cause })),
    Effect.map((parsed) => {
      const ipv4Address = normalizeNetbirdIpv4(parsed.netbirdIp);
      const fqdn = normalizeFqdn(parsed.fqdn);
      const managementConnected = parsed.management?.connected === true;
      const signalConnected = parsed.signal?.connected === true;
      const running = managementConnected || (signalConnected && ipv4Address !== null);
      const peers: Array<NetbirdPeer> = [];
      for (const peer of parsed.peers?.details ?? []) {
        const peerFqdn = normalizeFqdn(peer.fqdn);
        const peerIp = normalizeNetbirdIpv4(peer.netbirdIp);
        if (peerFqdn === null && peerIp === null) continue;
        const name = (peerFqdn?.split(".")[0] ?? "") || peerIp || "";
        if (!name) continue;
        const statusText = typeof peer.status === "string" ? peer.status.trim().toLowerCase() : "";
        peers.push({
          name,
          fqdn: peerFqdn,
          ipv4Address: peerIp,
          online: statusText === "connected",
          os: typeof peer.os === "string" && peer.os.trim().length > 0 ? peer.os.trim() : null,
        });
      }
      return { running, fqdn, ipv4Address, peers };
    }),
  );

const collectText = <E>(stream: Stream.Stream<Uint8Array, E>): Effect.Effect<string, E> =>
  stream.pipe(
    Stream.decodeText(),
    Stream.runFold(
      () => "",
      (acc, chunk) => acc + chunk,
    ),
  );

const readNetbirdOutput = Effect.fn("netbird.readNetbirdOutput")(function* (
  args: readonly string[],
  timeout: Duration.Duration = NETBIRD_STATUS_TIMEOUT,
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const hostPlatform = yield* HostProcess.Platform;
  const executable = netbirdCommandForPlatform(hostPlatform);
  const commandContext = {
    executable,
    subcommand: "status" as const,
    argumentCount: args.length,
  };
  const command = ChildProcess.make(executable, [...args], {
    forceKillAfter: NETBIRD_KILL_GRACE,
  });
  return yield* Effect.gen(function* () {
    const child = yield* spawner.spawn(command).pipe(
      Effect.mapError((cause) => new NetbirdCommandSpawnError({ ...commandContext, cause })),
      Effect.catchDefect((cause) =>
        Effect.fail(new NetbirdCommandSpawnError({ ...commandContext, cause })),
      ),
    );
    const [stdout, stderr, exitCode] = yield* Effect.all(
      [
        collectText(child.stdout),
        collectText(child.stderr),
        child.exitCode.pipe(Effect.map(Number)),
      ],
      { concurrency: "unbounded" },
    ).pipe(Effect.mapError((cause) => new NetbirdCommandOutputError({ ...commandContext, cause })));
    if (exitCode !== 0) {
      return yield* new NetbirdCommandExitError({
        ...commandContext,
        exitCode,
        stdoutLength: stdout.length,
        stderrLength: stderr.length,
      });
    }
    return stdout;
  }).pipe(
    Effect.scoped,
    Effect.timeout(timeout),
    Effect.catchTags({
      TimeoutError: (cause) =>
        Effect.fail(
          new NetbirdCommandTimeoutError({
            ...commandContext,
            timeoutMs: Duration.toMillis(timeout),
            cause,
          }),
        ),
    }),
  );
});

export const readNetbirdStatus = readNetbirdOutput(["status", "--json"]).pipe(
  Effect.flatMap(parseNetbirdStatus),
);
