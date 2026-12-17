import {
  BuiltInTunnelConfigureInput,
  BuiltInTunnelError,
  BuiltInTunnelMode,
  type BuiltInTunnelStatus,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as RelayClient from "@t3tools/shared/relayClient";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { HttpClient, HttpClientResponse } from "effect/http";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as RelayClientLedger from "../cloud/RelayClientLedger.ts";
import * as ServerConfig from "../config.ts";
import * as ManagedLimits from "../policy/managedLimits.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";

export const BUILT_IN_TUNNEL_CONFIG_SECRET_KEY = "built-in-tunnel-config";
export const BUILT_IN_TUNNEL_TOKEN_SECRET_KEY = "built-in-tunnel-token";

const PersistedBuiltInTunnelConfig = Schema.Struct({
  mode: BuiltInTunnelMode,
  publicUrl: Schema.NullOr(Schema.String),
});
type PersistedBuiltInTunnelConfig = typeof PersistedBuiltInTunnelConfig.Type;

const decodePersistedConfig = Schema.decodeUnknownOption(
  Schema.fromJsonString(PersistedBuiltInTunnelConfig),
);
const encodePersistedConfig = Schema.encodeSync(
  Schema.fromJsonString(PersistedBuiltInTunnelConfig),
);

const ConnectorConfigBody = Schema.Struct({
  config: Schema.Struct({
    ingress: Schema.optional(
      Schema.NullOr(
        Schema.Array(
          Schema.Struct({
            hostname: Schema.optional(Schema.String),
            service: Schema.optional(Schema.String),
          }),
        ),
      ),
    ),
  }),
});

const QUICK_TUNNEL_URL_PATTERN = /\b(https:\/\/[a-z0-9-]+\.trycloudflare\.com)\b/iu;
const METRICS_ADDRESS_PATTERN = /\bStarting metrics server on (127\.0\.0\.1:\d+)\/metrics\b/u;
const PROTOCOL_PATTERN = /\bprotocol=(\w+)/u;
const REGISTERED_PATTERN = /\bRegistered tunnel connection\b/iu;
const TOKEN_REJECTED_PATTERN =
  /\b(?:Provided Tunnel token is not valid|Invalid tunnel secret|Unauthorized:|Tunnel not found|Record for tunnel not found)\b/iu;

const FORCE_KILL_AFTER = Duration.seconds(5);
const RESTART_STABLE_UPTIME_MS = 30_000;
const RESTART_BACKOFF_BASE_MS = 1_000;
const RESTART_BACKOFF_MAX_MS = 60_000;
const METRICS_FETCH_TIMEOUT = Duration.seconds(3);
const METRICS_CONFIG_RETRY_DELAY = Duration.seconds(1);

export function extractQuickTunnelUrl(line: string): string | null {
  const match = QUICK_TUNNEL_URL_PATTERN.exec(line);
  if (match === null) return null;
  return `${match[1]!.toLowerCase()}/`;
}

export function normalizeBuiltInTunnelToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  // Users often paste the full command shown in Cloudflare Zero Trust ("cloudflared service install <token>"
  // or "cloudflared tunnel run --token <token>"). Accept the bare token or those copy-pasted forms.
  const tokenFlagMatch = /(?:^|\s)--token(?:=|\s+)([^\s"']+)/u.exec(trimmed);
  const serviceInstallMatch = /^cloudflared(?:\.exe)?\s+service\s+install\s+([^\s"']+)$/iu.exec(
    trimmed,
  );
  const candidate = (tokenFlagMatch?.[1] ?? serviceInstallMatch?.[1] ?? trimmed).trim();
  if (candidate.length === 0 || /\s/u.test(candidate)) return null;
  return candidate;
}

export function normalizeBuiltInTunnelPublicUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const withScheme = /^https?:\/\//iu.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (parsed.search !== "" || parsed.hash !== "") return null;
  if (parsed.pathname !== "" && parsed.pathname !== "/") return null;
  if (parsed.hostname.trim().length === 0) return null;
  return `${parsed.origin}/`;
}

function isBuiltInTunnelTokenRejectedLine(line: string): boolean {
  return TOKEN_REJECTED_PATTERN.test(line);
}

interface ActiveProcess {
  readonly child: ChildProcessSpawner.ChildProcessHandle;
  readonly scope: Scope.Closeable;
  readonly mode: Exclude<BuiltInTunnelMode, "off">;
  readonly configKey: string;
  readonly token: string | null;
  readonly startedAtMillis: number;
  readonly registered: Deferred.Deferred<void>;
  readonly metricsAddress: Deferred.Deferred<string>;
}

export class BuiltInTunnel extends Context.Service<
  BuiltInTunnel,
  {
    readonly getStatus: Effect.Effect<BuiltInTunnelStatus>;
    readonly changes: Stream.Stream<BuiltInTunnelStatus>;
    readonly publicUrlChanges: Stream.Stream<string | null>;
    readonly activePublicUrl: Effect.Effect<Option.Option<string>>;
    readonly configure: (
      input: BuiltInTunnelConfigureInput,
    ) => Effect.Effect<BuiltInTunnelStatus, BuiltInTunnelError>;
    readonly startFromConfig: (localOrigin: string) => Effect.Effect<void>;
    readonly stop: Effect.Effect<void>;
  }
>()("t3/tunnel/BuiltInTunnel") {}

function tunnelRuntimeConfigKey(input: {
  readonly mode: Exclude<BuiltInTunnelMode, "off">;
  readonly localOrigin: string;
  readonly publicUrl: string | null;
  readonly token: string | null;
}): string {
  return JSON.stringify(input);
}

const OFF_STATUS: BuiltInTunnelStatus = {
  mode: "off",
  phase: "off",
  publicUrl: null,
  configuredPublicUrl: null,
  hasSavedToken: false,
  protocol: null,
  binaryVersion: null,
  pid: null,
  error: null,
};

const stopProcess = (active: ActiveProcess | null) =>
  active === null
    ? Effect.void
    : Scope.close(active.scope, Exit.void).pipe(
        Effect.tap(() =>
          Effect.logInfo("Built-in Cloudflare tunnel stopped", {
            pid: Number(active.child.pid),
            mode: active.mode,
          }),
        ),
        Effect.ignore,
      );

const make = Effect.gen(function* () {
  const config = yield* ServerConfig.ServerConfig;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const relayClient = yield* RelayClient.RelayClient;
  const relayClientLedger = yield* RelayClientLedger.RelayClientLedger;
  const secrets = yield* ServerSecretStore.ServerSecretStore;
  const httpClient = HttpClient.withScope(yield* HttpClient.HttpClient);
  const managedPolicy = yield* ManagedPolicy.ManagedPolicy;
  const hostEnv = yield* HostProcess.Environment;
  const runtimeScope = yield* Effect.scope;

  const remoteAllowed = ManagedLimits.allowsRemoteClients(managedPolicy);
  const semaphore = yield* Semaphore.make(1);
  const activeRef = yield* Ref.make<ActiveProcess | null>(null);
  const localOriginRef = yield* Ref.make(`http://127.0.0.1:${config.port}`);
  const restartDelayRef = yield* Ref.make(0);
  const tokenRejectedRef = yield* Ref.make(false);

  let shutdownSignalReceived = false;
  const onShutdownSignal = () => {
    shutdownSignalReceived = true;
  };
  yield* Effect.acquireRelease(
    Effect.sync(() => {
      process.on("SIGINT", onShutdownSignal);
      process.on("SIGTERM", onShutdownSignal);
    }),
    () =>
      Effect.sync(() => {
        process.off("SIGINT", onShutdownSignal);
        process.off("SIGTERM", onShutdownSignal);
      }),
  );

  const readPersistedConfig = secrets.get(BUILT_IN_TUNNEL_CONFIG_SECRET_KEY).pipe(
    Effect.map(Option.flatMap((bytes) => decodePersistedConfig(new TextDecoder().decode(bytes)))),
    Effect.map(
      Option.getOrElse((): PersistedBuiltInTunnelConfig => ({ mode: "off", publicUrl: null })),
    ),
    Effect.orElseSucceed((): PersistedBuiltInTunnelConfig => ({ mode: "off", publicUrl: null })),
  );

  const writePersistedConfig = (next: PersistedBuiltInTunnelConfig) =>
    secrets
      .set(BUILT_IN_TUNNEL_CONFIG_SECRET_KEY, new TextEncoder().encode(encodePersistedConfig(next)))
      .pipe(
        Effect.catch((cause) =>
          Effect.logWarning("Failed to persist built-in tunnel configuration", { cause }),
        ),
      );

  const readSavedToken = secrets.get(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY).pipe(
    Effect.map(
      Option.flatMap((bytes) => {
        const value = new TextDecoder().decode(bytes).trim();
        return value.length > 0 ? Option.some(value) : Option.none<string>();
      }),
    ),
    Effect.orElseSucceed(() => Option.none<string>()),
  );

  const initialPersisted = yield* readPersistedConfig;
  const initialToken = yield* readSavedToken;
  const initialBinary = yield* relayClient.resolve.pipe(Effect.orElseSucceed(() => null));

  const desiredConfigRef = yield* Ref.make<PersistedBuiltInTunnelConfig>(initialPersisted);
  const statusRef = yield* SubscriptionRef.make<BuiltInTunnelStatus>({
    ...OFF_STATUS,
    mode: remoteAllowed ? initialPersisted.mode : "off",
    configuredPublicUrl: initialPersisted.publicUrl,
    hasSavedToken: Option.isSome(initialToken),
    binaryVersion: initialBinary?.status === "available" ? initialBinary.version : null,
  });

  const updateStatus = (updater: (current: BuiltInTunnelStatus) => BuiltInTunnelStatus) =>
    SubscriptionRef.update(statusRef, updater);

  const stopActive = Effect.uninterruptible(
    Effect.gen(function* () {
      const current = yield* Ref.getAndSet(activeRef, null);
      yield* stopProcess(current);
    }),
  );

  yield* Effect.addFinalizer(() => stopActive);

  const discoverHostnameFromMetrics = Effect.fnUntraced(function* (proc: ActiveProcess) {
    const metricsAddress = yield* Deferred.await(proc.metricsAddress).pipe(
      Effect.timeoutOption(Duration.seconds(15)),
    );
    if (Option.isNone(metricsAddress)) return;
    const configUrl = `http://${metricsAddress.value}/config`;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const active = yield* Ref.get(activeRef);
      if (active !== proc) return;
      const body = yield* httpClient.get(configUrl).pipe(
        Effect.flatMap(HttpClientResponse.filterStatusOk),
        Effect.flatMap(HttpClientResponse.schemaBodyJson(ConnectorConfigBody)),
        Effect.scoped,
        Effect.withTracerEnabled(false),
        Effect.timeoutOption(METRICS_FETCH_TIMEOUT),
        Effect.orElseSucceed(() => Option.none<typeof ConnectorConfigBody.Type>()),
      );
      if (Option.isSome(body)) {
        const host = body.value.config.ingress?.find(
          (rule) => typeof rule.hostname === "string" && rule.hostname.trim().length > 0,
        )?.hostname;
        if (host) {
          const normalized = normalizeBuiltInTunnelPublicUrl(host);
          if (normalized !== null) {
            yield* updateStatus((current) =>
              current.pid === Number(proc.child.pid) && current.configuredPublicUrl === null
                ? { ...current, publicUrl: normalized }
                : current,
            );
            return;
          }
        }
      }
      yield* Effect.sleep(METRICS_CONFIG_RETRY_DELAY);
    }
  });

  const observeOutput = (proc: ActiveProcess) =>
    proc.child.all.pipe(
      Stream.decodeText(),
      Stream.splitLines,
      Stream.map((line) => line.trim()),
      Stream.filter((line) => line.length > 0),
      Stream.runForEach((line) =>
        Effect.gen(function* () {
          const active = yield* Ref.get(activeRef);
          if (active !== proc) return;

          const safeLine = proc.token ? line.replaceAll(proc.token, "<redacted>") : line;
          const metricsMatch = METRICS_ADDRESS_PATTERN.exec(line);
          if (metricsMatch?.[1]) {
            yield* Deferred.succeed(proc.metricsAddress, metricsMatch[1]).pipe(Effect.ignore);
          }

          if (proc.mode === "quick") {
            const quickUrl = extractQuickTunnelUrl(line);
            if (quickUrl !== null) {
              yield* Effect.logInfo("Built-in Cloudflare Quick Tunnel URL ready", {
                pid: Number(proc.child.pid),
                publicUrl: quickUrl,
              });
              yield* updateStatus((current) =>
                current.pid === Number(proc.child.pid)
                  ? { ...current, publicUrl: quickUrl, error: null }
                  : current,
              );
            }
          }

          if (REGISTERED_PATTERN.test(line)) {
            const protocol = PROTOCOL_PATTERN.exec(line)?.[1] ?? null;
            const firstRegister = yield* Deferred.succeed(proc.registered, undefined);
            yield* updateStatus((current) =>
              current.pid === Number(proc.child.pid)
                ? {
                    ...current,
                    phase: "running",
                    protocol: protocol ?? current.protocol,
                    error: null,
                  }
                : current,
            );
            if (firstRegister && proc.mode === "token") {
              yield* Effect.forkIn(discoverHostnameFromMetrics(proc), proc.scope);
            }
            return;
          }

          if (proc.mode === "token" && isBuiltInTunnelTokenRejectedLine(line)) {
            yield* Ref.set(tokenRejectedRef, true);
            const message = "Cloudflare rejected the tunnel token. Verify the token and try again.";
            yield* Effect.logWarning("Built-in Cloudflare tunnel rejected token", {
              pid: Number(proc.child.pid),
              output: safeLine,
            });
            yield* updateStatus((current) =>
              current.pid === Number(proc.child.pid)
                ? { ...current, phase: "error", error: message }
                : current,
            );
            return;
          }

          if (/\b(?:ERR|FTL|PNC)\b/u.test(line)) {
            yield* Effect.logWarning("Built-in Cloudflare tunnel reported error", {
              pid: Number(proc.child.pid),
              mode: proc.mode,
              output: safeLine,
            });
          } else {
            yield* Effect.logDebug("Built-in Cloudflare tunnel output", {
              pid: Number(proc.child.pid),
              mode: proc.mode,
              output: safeLine,
            });
          }
        }),
      ),
      Effect.catchCause((cause) =>
        Effect.logWarning("Built-in Cloudflare tunnel output observer failed", {
          cause,
          pid: Number(proc.child.pid),
        }),
      ),
    );

  let reconcileLocked: (
    desired: PersistedBuiltInTunnelConfig,
    token: Option.Option<string>,
    options?: { readonly failOnError?: boolean },
  ) => Effect.Effect<BuiltInTunnelStatus, BuiltInTunnelError>;

  const superviseProcess = Effect.fnUntraced(
    function* (proc: ActiveProcess) {
      const exitResult = yield* Effect.result(proc.child.exitCode);
      const activeAtExit = yield* Ref.get(activeRef);
      if (activeAtExit !== proc) return;

      const rejected = yield* Ref.get(tokenRejectedRef);
      if (rejected) {
        yield* semaphore.withPermits(1)(
          Effect.gen(function* () {
            if ((yield* Ref.get(activeRef)) !== proc) return;
            yield* Ref.set(activeRef, null);
            yield* stopProcess(proc);
            yield* updateStatus((current) => ({
              ...current,
              phase: "error",
              pid: null,
              publicUrl: null,
            }));
          }),
        );
        return;
      }

      const registered = yield* Deferred.isDone(proc.registered);
      const uptimeMs = (yield* Clock.currentTimeMillis) - proc.startedAtMillis;
      const stable = uptimeMs >= RESTART_STABLE_UPTIME_MS && registered;
      const delayMs = yield* Ref.modify(restartDelayRef, (current) =>
        stable
          ? [0, RESTART_BACKOFF_BASE_MS]
          : [
              current,
              current === 0
                ? RESTART_BACKOFF_BASE_MS
                : Math.min(current * 2, RESTART_BACKOFF_MAX_MS),
            ],
      );

      if (delayMs > 0) {
        yield* Effect.logWarning("Built-in Cloudflare tunnel exited; delaying restart", {
          pid: Number(proc.child.pid),
          mode: proc.mode,
          delayMs,
          ...(Result.isSuccess(exitResult) ? { exitCode: Number(exitResult.success) } : {}),
        });
        yield* Effect.sleep(Duration.millis(delayMs));
      }

      yield* semaphore.withPermits(1)(
        Effect.gen(function* () {
          if ((yield* Ref.get(activeRef)) !== proc) return;
          yield* Ref.set(activeRef, null);
          yield* stopProcess(proc);

          const desired = yield* Ref.get(desiredConfigRef);
          if (shutdownSignalReceived || desired.mode === "off") {
            return;
          }
          const savedToken = yield* readSavedToken;
          yield* Effect.logWarning("Built-in Cloudflare tunnel exited; restarting", {
            pid: Number(proc.child.pid),
            mode: desired.mode,
          });
          yield* reconcileLocked(desired, savedToken, { failOnError: false }).pipe(Effect.ignore);
        }),
      );
    },
    Effect.catchCause((cause) =>
      Effect.logWarning("Built-in Cloudflare tunnel supervisor failed", { cause }),
    ),
  );

  reconcileLocked = Effect.fn("BuiltInTunnel.reconcile")(function* (
    desired: PersistedBuiltInTunnelConfig,
    token: Option.Option<string>,
    options?: { readonly failOnError?: boolean },
  ) {
    const failOnError = options?.failOnError === true;
    const hasSavedToken = Option.isSome(token);

    if (desired.mode === "off") {
      yield* stopActive;
      yield* Ref.set(restartDelayRef, 0);
      yield* Ref.set(tokenRejectedRef, false);
      const binary = yield* relayClient.resolve.pipe(Effect.orElseSucceed(() => null));
      const next: BuiltInTunnelStatus = {
        mode: "off",
        phase: "off",
        publicUrl: null,
        configuredPublicUrl: desired.publicUrl,
        hasSavedToken,
        protocol: null,
        binaryVersion: binary?.status === "available" ? binary.version : null,
        pid: null,
        error: null,
      };
      yield* SubscriptionRef.set(statusRef, next);
      return next;
    }

    if (!remoteAllowed) {
      yield* stopActive;
      const reason = ManagedLimits.refuseRemoteClients(
        managedPolicy,
        "so the built-in Cloudflare tunnel cannot be enabled",
      ).message;
      const next: BuiltInTunnelStatus = {
        mode: "off",
        phase: "error",
        publicUrl: null,
        configuredPublicUrl: desired.publicUrl,
        hasSavedToken,
        protocol: null,
        binaryVersion: null,
        pid: null,
        error: reason,
      };
      yield* SubscriptionRef.set(statusRef, next);
      if (failOnError) {
        return yield* new BuiltInTunnelError({ reason: "managed_by_policy", message: reason });
      }
      return next;
    }

    if (desired.mode === "token" && Option.isNone(token)) {
      yield* stopActive;
      const message = "A Cloudflare Tunnel token is required for Named Tunnel mode.";
      const next: BuiltInTunnelStatus = {
        mode: desired.mode,
        phase: "error",
        publicUrl: null,
        configuredPublicUrl: desired.publicUrl,
        hasSavedToken: false,
        protocol: null,
        binaryVersion: null,
        pid: null,
        error: message,
      };
      yield* SubscriptionRef.set(statusRef, next);
      if (failOnError) {
        return yield* new BuiltInTunnelError({ reason: "invalid_configuration", message });
      }
      return next;
    }

    const activeMode: Exclude<BuiltInTunnelMode, "off"> = desired.mode;
    const localOrigin = yield* Ref.get(localOriginRef);
    const configKey = tunnelRuntimeConfigKey({
      mode: activeMode,
      localOrigin,
      publicUrl: desired.publicUrl,
      token: Option.getOrNull(token),
    });
    const existing = yield* Ref.get(activeRef);
    if (existing?.configKey === configKey) {
      const running = yield* existing.child.isRunning.pipe(Effect.orElseSucceed(() => false));
      if (running) {
        return yield* SubscriptionRef.get(statusRef);
      }
    }

    yield* stopActive;
    yield* Ref.set(tokenRejectedRef, false);

    let executable = yield* relayClient.resolve;
    if (executable.status === "missing") {
      yield* updateStatus((current) => ({
        ...current,
        mode: desired.mode,
        phase: "installing",
        publicUrl: desired.mode === "token" ? desired.publicUrl : null,
        configuredPublicUrl: desired.publicUrl,
        hasSavedToken,
        protocol: null,
        pid: null,
        error: null,
      }));
      const installed = yield* relayClient.install.pipe(Effect.result);
      if (Result.isFailure(installed)) {
        const message = installed.failure.message;
        const next: BuiltInTunnelStatus = {
          mode: desired.mode,
          phase: "error",
          publicUrl: null,
          configuredPublicUrl: desired.publicUrl,
          hasSavedToken,
          protocol: null,
          binaryVersion: null,
          pid: null,
          error: message,
        };
        yield* SubscriptionRef.set(statusRef, next);
        if (failOnError) {
          return yield* new BuiltInTunnelError({
            reason:
              installed.failure.reason === "unsupported_platform"
                ? "unsupported_platform"
                : "install_failed",
            message,
          });
        }
        return next;
      }
      executable = installed.success;
    }

    if (executable.status !== "available") {
      const message = `Built-in Cloudflare tunnel is unsupported on ${executable.platform}-${executable.arch}.`;
      const next: BuiltInTunnelStatus = {
        mode: desired.mode,
        phase: "error",
        publicUrl: null,
        configuredPublicUrl: desired.publicUrl,
        hasSavedToken,
        protocol: null,
        binaryVersion: null,
        pid: null,
        error: message,
      };
      yield* SubscriptionRef.set(statusRef, next);
      if (failOnError) {
        return yield* new BuiltInTunnelError({ reason: "unsupported_platform", message });
      }
      return next;
    }

    const args =
      desired.mode === "quick"
        ? [
            "tunnel",
            "--no-autoupdate",
            "--loglevel",
            "info",
            "--output",
            "default",
            "--metrics",
            "127.0.0.1:0",
            "--url",
            localOrigin,
          ]
        : [
            "tunnel",
            "--no-autoupdate",
            "--loglevel",
            "info",
            "--output",
            "default",
            "--metrics",
            "127.0.0.1:0",
            "run",
          ];

    const tunnelToken = desired.mode === "token" ? Option.getOrNull(token) : null;
    const processEnv: Record<string, string | undefined> = {
      ...hostEnv,
      ...(hostEnv.TUNNEL_POST_QUANTUM?.trim() ? {} : { TUNNEL_POST_QUANTUM: "true" }),
      ...(tunnelToken !== null ? { TUNNEL_TOKEN: tunnelToken } : {}),
    };

    const procScope = yield* Scope.make("sequential");
    let forgetPid: Effect.Effect<void> = Effect.void;
    yield* Scope.addFinalizer(
      procScope,
      Effect.suspend(() => forgetPid),
    );

    const spawned = yield* Effect.uninterruptibleMask((restore) =>
      restore(
        spawner
          .spawn(
            ChildProcess.make(executable.executablePath, args, {
              detached: false,
              forceKillAfter: FORCE_KILL_AFTER,
              env: processEnv,
              shell: false,
              stderr: "pipe",
              stdout: "pipe",
            }),
          )
          .pipe(Effect.provideService(Scope.Scope, procScope), Effect.result),
      ).pipe(
        Effect.onInterrupt(() => Scope.close(procScope, Exit.void).pipe(Effect.ignore)),
        Effect.tap((result) =>
          Result.isFailure(result)
            ? Scope.close(procScope, Exit.void).pipe(Effect.ignore)
            : Effect.gen(function* () {
                const child = result.success;
                forgetPid = yield* relayClientLedger.track(Number(child.pid));
                const proc: ActiveProcess = {
                  child,
                  scope: procScope,
                  mode: activeMode,
                  configKey,
                  token: tunnelToken,
                  startedAtMillis: yield* Clock.currentTimeMillis,
                  registered: yield* Deferred.make<void>(),
                  metricsAddress: yield* Deferred.make<string>(),
                };
                yield* Ref.set(activeRef, proc);
                yield* SubscriptionRef.set(statusRef, {
                  mode: desired.mode,
                  phase: "starting",
                  publicUrl: desired.mode === "token" ? desired.publicUrl : null,
                  configuredPublicUrl: desired.publicUrl,
                  hasSavedToken,
                  protocol: null,
                  binaryVersion: executable.version,
                  pid: Number(child.pid),
                  error: null,
                });
                yield* Effect.logInfo("Built-in Cloudflare tunnel process started", {
                  pid: Number(child.pid),
                  mode: desired.mode,
                  version: executable.version,
                  source: executable.source,
                });
                yield* Effect.forkIn(restore(observeOutput(proc)), procScope);
                yield* Effect.forkIn(restore(superviseProcess(proc)), procScope);
              }),
        ),
      ),
    );

    if (Result.isFailure(spawned)) {
      const message = `Failed to start cloudflared: ${String(spawned.failure)}`;
      const next: BuiltInTunnelStatus = {
        mode: desired.mode,
        phase: "error",
        publicUrl: null,
        configuredPublicUrl: desired.publicUrl,
        hasSavedToken,
        protocol: null,
        binaryVersion: executable.version,
        pid: null,
        error: message,
      };
      yield* SubscriptionRef.set(statusRef, next);
      if (failOnError) {
        return yield* new BuiltInTunnelError({ reason: "start_failed", message });
      }
      return next;
    }

    return yield* SubscriptionRef.get(statusRef);
  });

  const configure: BuiltInTunnel["Service"]["configure"] = Effect.fn("BuiltInTunnel.configure")(
    function* (input) {
      const currentPersisted = yield* Ref.get(desiredConfigRef);
      let nextToken = yield* readSavedToken;

      if (input.clearSavedToken === true || input.token === null) {
        yield* secrets
          .remove(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY)
          .pipe(
            Effect.catch((cause) =>
              Effect.logWarning("Failed to clear saved built-in tunnel token", { cause }),
            ),
          );
        nextToken = Option.none();
      } else if (typeof input.token === "string" && input.token.trim().length > 0) {
        const normalizedToken = normalizeBuiltInTunnelToken(input.token);
        if (normalizedToken === null) {
          return yield* new BuiltInTunnelError({
            reason: "invalid_configuration",
            message: "Invalid Cloudflare Tunnel token format.",
          });
        }
        yield* secrets
          .set(BUILT_IN_TUNNEL_TOKEN_SECRET_KEY, new TextEncoder().encode(normalizedToken))
          .pipe(
            Effect.mapError(
              (cause) =>
                new BuiltInTunnelError({
                  reason: "start_failed",
                  message: `Could not store the tunnel token: ${cause.message}`,
                }),
            ),
          );
        nextToken = Option.some(normalizedToken);
      }

      let nextPublicUrl = currentPersisted.publicUrl;
      if (input.publicUrl !== undefined) {
        if (input.publicUrl === null || input.publicUrl.trim().length === 0) {
          nextPublicUrl = null;
        } else {
          const normalized = normalizeBuiltInTunnelPublicUrl(input.publicUrl);
          if (normalized === null) {
            return yield* new BuiltInTunnelError({
              reason: "invalid_configuration",
              message:
                "Public tunnel URL must be a valid https:// origin (for example https://nolu.example.com).",
            });
          }
          nextPublicUrl = normalized;
        }
      }

      if (input.mode === "token" && Option.isNone(nextToken)) {
        return yield* new BuiltInTunnelError({
          reason: "invalid_configuration",
          message: "Enter a Cloudflare Tunnel token to start a Named Tunnel.",
        });
      }

      const nextPersisted: PersistedBuiltInTunnelConfig = {
        mode: input.mode,
        publicUrl: nextPublicUrl,
      };
      yield* Ref.set(desiredConfigRef, nextPersisted);
      yield* writePersistedConfig(nextPersisted);
      yield* Ref.set(restartDelayRef, 0);

      return yield* reconcileLocked(nextPersisted, nextToken, { failOnError: true });
    },
    semaphore.withPermits(1),
  );

  const startFromConfig: BuiltInTunnel["Service"]["startFromConfig"] = Effect.fn(
    "BuiltInTunnel.startFromConfig",
  )(function* (localOrigin: string) {
    yield* Ref.set(localOriginRef, localOrigin);
    const persisted = yield* Ref.get(desiredConfigRef);
    const desired: PersistedBuiltInTunnelConfig =
      config.builtInTunnelQuickEnabled && persisted.mode === "off"
        ? { ...persisted, mode: "quick" }
        : persisted;
    if (desired.mode === "off") return;
    yield* Ref.set(desiredConfigRef, desired);
    const token = yield* readSavedToken;
    yield* reconcileLocked(desired, token, { failOnError: false }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("Failed to start built-in Cloudflare tunnel on startup", { cause }),
      ),
      Effect.forkIn(runtimeScope),
    );
  }, semaphore.withPermits(1));

  const stop = semaphore.withPermits(1)(
    Effect.gen(function* () {
      yield* Ref.update(desiredConfigRef, (current) => ({ ...current, mode: "off" as const }));
      yield* stopActive;
      yield* updateStatus((current) => ({
        ...current,
        mode: "off",
        phase: "off",
        publicUrl: null,
        protocol: null,
        pid: null,
        error: null,
      }));
    }),
  );

  const getStatus = SubscriptionRef.get(statusRef);
  const changes = SubscriptionRef.changes(statusRef);
  const publicUrlChanges = changes.pipe(
    Stream.map((status) => status.publicUrl),
    Stream.changes,
  );
  const activePublicUrl = getStatus.pipe(
    Effect.map((status) => Option.fromNullishOr(status.publicUrl)),
  );

  return BuiltInTunnel.of({
    getStatus,
    changes,
    publicUrlChanges,
    activePublicUrl,
    configure,
    startFromConfig,
    stop,
  });
});

export const layer = Layer.effect(BuiltInTunnel, make);
