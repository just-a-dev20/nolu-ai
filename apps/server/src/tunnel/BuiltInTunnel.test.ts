import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as RelayClient from "@t3tools/shared/relayClient";
import { describe, expect, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as RelayClientLedger from "../cloud/RelayClientLedger.ts";
import * as ServerConfig from "../config.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import * as BuiltInTunnel from "./BuiltInTunnel.ts";

interface SpawnedCall {
  readonly command: string;
  readonly args: ReadonlyArray<string>;
  readonly env: Record<string, string | undefined>;
}

const makeFakeSpawner = (
  onSpawn: (call: SpawnedCall) => {
    readonly output: Stream.Stream<Uint8Array>;
    readonly exitDeferred: Deferred.Deferred<ChildProcessSpawner.ExitCode>;
  },
) => {
  const calls: Array<SpawnedCall> = [];
  let nextPid = 42000;
  const layer = Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.gen(function* () {
        if (command._tag !== "StandardCommand") {
          return yield* Effect.die(new Error("Expected StandardCommand"));
        }
        const call: SpawnedCall = {
          command: command.command,
          args: command.args.map((arg) => (typeof arg === "string" ? arg : String(arg))),
          env: Object.fromEntries(
            Object.entries(command.options.env ?? {}).map(([key, value]) => [
              key,
              typeof value === "string" ? value : undefined,
            ]),
          ),
        };
        calls.push(call);
        const pid = ChildProcessSpawner.ProcessId(nextPid++);
        const { output, exitDeferred } = onSpawn(call);
        yield* Effect.addFinalizer(() =>
          Deferred.succeed(exitDeferred, ChildProcessSpawner.ExitCode(0)).pipe(Effect.ignore),
        );
        return ChildProcessSpawner.makeHandle({
          pid,
          exitCode: Deferred.await(exitDeferred),
          exitStatus: Deferred.await(exitDeferred).pipe(
            Effect.map((code) => ({ _tag: "Exited" as const, code })),
          ),
          isRunning: Deferred.isDone(exitDeferred).pipe(Effect.map((done) => !done)),
          kill: () =>
            Deferred.succeed(exitDeferred, ChildProcessSpawner.ExitCode(0)).pipe(Effect.asVoid),
          unref: Effect.succeed(Effect.void),
          stdin: Sink.drain,
          stdout: Stream.empty,
          stderr: Stream.empty,
          all: output,
          getInputFd: () => ({}) as never,
          getOutputFd: () => Stream.empty,
        });
      }),
    ),
  );
  return { calls, layer };
};

const makeAvailableRelayClientLayer = (version = "2026.10.4") =>
  Layer.succeed(
    RelayClient.RelayClient,
    RelayClient.RelayClient.of({
      resolve: Effect.succeed({
        status: "available",
        executablePath: "/usr/local/bin/cloudflared",
        source: "managed",
        version,
      }),
      install: Effect.succeed({
        status: "available",
        executablePath: "/usr/local/bin/cloudflared",
        source: "managed",
        version,
      }),
      installWithProgress: () =>
        Effect.succeed({
          status: "available",
          executablePath: "/usr/local/bin/cloudflared",
          source: "managed",
          version,
        }),
      pruneManagedVersions: Effect.void,
    }),
  );

const noopHttpClientLayer = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request) =>
    Effect.succeed(HttpClientResponse.fromWeb(request, new Response("{}", { status: 404 }))),
  ),
);

const noopLedgerLayer = Layer.succeed(
  RelayClientLedger.RelayClientLedger,
  RelayClientLedger.RelayClientLedger.of({
    track: () => Effect.succeed(Effect.void),
  }),
);

describe("BuiltInTunnel helpers", () => {
  it("extracts Quick Tunnel trycloudflare URLs", () => {
    expect(
      BuiltInTunnel.extractQuickTunnelUrl(
        "2026-12-17T10:00:00Z INF |  https://gentle-river-42.trycloudflare.com  |",
      ),
    ).toBe("https://gentle-river-42.trycloudflare.com/");
    expect(BuiltInTunnel.extractQuickTunnelUrl("INF Registered tunnel connection")).toBeNull();
  });

  it("normalizes bare tokens and copy-pasted cloudflared commands", () => {
    expect(BuiltInTunnel.normalizeBuiltInTunnelToken("eyJhIjoiMSJ9")).toBe("eyJhIjoiMSJ9");
    expect(
      BuiltInTunnel.normalizeBuiltInTunnelToken("cloudflared tunnel run --token eyJhIjoiMSJ9"),
    ).toBe("eyJhIjoiMSJ9");
    expect(
      BuiltInTunnel.normalizeBuiltInTunnelToken("cloudflared service install eyJhIjoiMSJ9"),
    ).toBe("eyJhIjoiMSJ9");
    expect(BuiltInTunnel.normalizeBuiltInTunnelToken("   ")).toBeNull();
    expect(BuiltInTunnel.normalizeBuiltInTunnelToken("bad token with spaces")).toBeNull();
  });

  it("validates and normalizes HTTPS public URLs", () => {
    expect(BuiltInTunnel.normalizeBuiltInTunnelPublicUrl("https://nolu.example.com")).toBe(
      "https://nolu.example.com/",
    );
    expect(BuiltInTunnel.normalizeBuiltInTunnelPublicUrl("nolu.example.com")).toBe(
      "https://nolu.example.com/",
    );
    expect(BuiltInTunnel.normalizeBuiltInTunnelPublicUrl("http://nolu.example.com")).toBeNull();
    expect(
      BuiltInTunnel.normalizeBuiltInTunnelPublicUrl("https://user:pass@nolu.example.com"),
    ).toBeNull();
    expect(
      BuiltInTunnel.normalizeBuiltInTunnelPublicUrl("https://nolu.example.com/sub"),
    ).toBeNull();
  });
});

describe("BuiltInTunnel service", () => {
  it.effect("runs Quick Tunnel, extracts public URL, and stops cleanly", () =>
    Effect.gen(function* () {
      const outputQueue = yield* Queue.unbounded<Uint8Array>();
      const exitDeferred = yield* Deferred.make<ChildProcessSpawner.ExitCode>();
      const spawner = makeFakeSpawner(() => ({
        output: Stream.fromQueue(outputQueue),
        exitDeferred,
      }));

      const serviceLayer = BuiltInTunnel.layer.pipe(
        Layer.provide(ServerSecretStore.layer),
        Layer.provide(makeAvailableRelayClientLayer()),
        Layer.provide(noopLedgerLayer),
        Layer.provide(ManagedPolicy.layerTest()),
        Layer.provide(noopHttpClientLayer),
        Layer.provide(spawner.layer),
        Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-built-in-tunnel-" })),
        Layer.provide(NodeCrypto.layer),
        Layer.provide(NodeServices.layer),
      );

      yield* Effect.gen(function* () {
        const tunnel = yield* BuiltInTunnel.BuiltInTunnel;
        const initial = yield* tunnel.getStatus;
        expect(initial.mode).toBe("off");
        expect(initial.phase).toBe("off");

        const starting = yield* tunnel.configure({ mode: "quick" });
        expect(starting.mode).toBe("quick");
        expect(starting.phase).toBe("starting");
        expect(spawner.calls).toHaveLength(1);
        expect(spawner.calls[0]?.args).toContain("--url");

        yield* Queue.offer(
          outputQueue,
          new TextEncoder().encode(
            "INF | https://warm-pine-99.trycloudflare.com |\nINF Registered tunnel connection connIndex=0 protocol=quic\n",
          ),
        );

        const running = yield* tunnel.changes.pipe(
          Stream.filter((status) => status.phase === "running" && status.publicUrl !== null),
          Stream.runHead,
        );
        expect(Option.isSome(running)).toBe(true);
        expect(Option.getOrThrow(running).publicUrl).toBe(
          "https://warm-pine-99.trycloudflare.com/",
        );
        expect(Option.getOrThrow(running).protocol).toBe("quic");

        const stopped = yield* tunnel.configure({ mode: "off" });
        expect(stopped.mode).toBe("off");
        expect(stopped.phase).toBe("off");
        expect(stopped.publicUrl).toBeNull();
      }).pipe(Effect.provide(serviceLayer));
    }),
  );

  it.effect(
    "stores Named Tunnel token in secret store, passes via TUNNEL_TOKEN env, and clears on request",
    () =>
      Effect.gen(function* () {
        const outputQueue = yield* Queue.unbounded<Uint8Array>();
        const exitDeferred = yield* Deferred.make<ChildProcessSpawner.ExitCode>();
        const spawner = makeFakeSpawner(() => ({
          output: Stream.fromQueue(outputQueue),
          exitDeferred,
        }));

        const serviceLayer = BuiltInTunnel.layer.pipe(
          Layer.provide(ServerSecretStore.layer),
          Layer.provide(makeAvailableRelayClientLayer()),
          Layer.provide(noopLedgerLayer),
          Layer.provide(ManagedPolicy.layerTest()),
          Layer.provide(noopHttpClientLayer),
          Layer.provide(spawner.layer),
          Layer.provide(
            ServerConfig.layerTest(process.cwd(), { prefix: "t3-built-in-tunnel-token-" }),
          ),
          Layer.provide(NodeCrypto.layer),
          Layer.provide(NodeServices.layer),
        );

        yield* Effect.gen(function* () {
          const tunnel = yield* BuiltInTunnel.BuiltInTunnel;
          const secretToken = "eyJ0b2tlbiI6InNlY3JldC12YWx1ZSJ9";
          const started = yield* tunnel.configure({
            mode: "token",
            token: `cloudflared tunnel run --token ${secretToken}`,
            publicUrl: "https://nolu.example.com",
          });

          expect(started.mode).toBe("token");
          expect(started.hasSavedToken).toBe(true);
          expect(started.publicUrl).toBe("https://nolu.example.com/");
          expect(JSON.stringify(started)).not.toContain(secretToken);

          expect(spawner.calls).toHaveLength(1);
          expect(spawner.calls[0]?.args.join(" ")).not.toContain(secretToken);
          expect(spawner.calls[0]?.env.TUNNEL_TOKEN).toBe(secretToken);
          expect(spawner.calls[0]?.env.TUNNEL_POST_QUANTUM).toBe("true");

          const cleared = yield* tunnel.configure({
            mode: "off",
            clearSavedToken: true,
          });
          expect(cleared.mode).toBe("off");
          expect(cleared.hasSavedToken).toBe(false);
        }).pipe(Effect.provide(serviceLayer));
      }),
  );

  it.effect("refuses built-in tunnel when managed policy disallows remote clients", () =>
    Effect.gen(function* () {
      const spawner = makeFakeSpawner(() => ({
        output: Stream.empty,
        exitDeferred: Deferred.makeUnsafe(),
      }));
      const policyLayer = ManagedPolicy.layerTest({
        schemaVersion: 1,
        organization: "Acme Corp",
        limits: { clients: ["desktop"] },
      });

      const serviceLayer = BuiltInTunnel.layer.pipe(
        Layer.provide(ServerSecretStore.layer),
        Layer.provide(makeAvailableRelayClientLayer()),
        Layer.provide(noopLedgerLayer),
        Layer.provide(policyLayer),
        Layer.provide(noopHttpClientLayer),
        Layer.provide(spawner.layer),
        Layer.provide(
          ServerConfig.layerTest(process.cwd(), { prefix: "t3-built-in-tunnel-policy-" }),
        ),
        Layer.provide(NodeCrypto.layer),
        Layer.provide(NodeServices.layer),
      );

      yield* Effect.gen(function* () {
        const tunnel = yield* BuiltInTunnel.BuiltInTunnel;
        const exit = yield* Effect.exit(tunnel.configure({ mode: "quick" }));
        expect(Exit.isFailure(exit)).toBe(true);
        expect(spawner.calls).toHaveLength(0);
      }).pipe(Effect.provide(serviceLayer));
    }),
  );
});
