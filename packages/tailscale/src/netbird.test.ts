import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import { ChildProcessSpawner } from "effect/process";
import * as HostProcess from "@t3tools/shared/HostProcess";

import { isNetbirdInterface, parseNetbirdStatus, readNetbirdStatus } from "./netbird.ts";
import { parseTailscaleMeshStatus } from "./tailscale.ts";

const encoder = new TextEncoder();

function mockHandle(result: { stdout?: string; stderr?: string; code?: number }) {
  return ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(1),
    exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(result.code ?? 0)),
    exitStatus: Effect.succeed({
      _tag: "Exited",
      code: ChildProcessSpawner.ExitCode(result.code ?? 0),
    }),
    isRunning: Effect.succeed(false),
    kill: () => Effect.void,
    unref: Effect.succeed(Effect.void),
    stdin: Sink.drain,
    stdout: Stream.make(encoder.encode(result.stdout ?? "")),
    stderr: Stream.make(encoder.encode(result.stderr ?? "")),
    all: Stream.empty,
    getInputFd: () => Sink.drain,
    getOutputFd: () => Stream.empty,
  });
}

describe("netbird", () => {
  it.effect("parses local status and peers from netbird status --json", () =>
    Effect.gen(function* () {
      const status = yield* parseNetbirdStatus(
        JSON.stringify({
          management: { connected: true },
          signal: { connected: true },
          netbirdIp: "100.88.1.5/16",
          fqdn: "home-server.netbird.cloud.",
          peers: {
            details: [
              {
                fqdn: "laptop.netbird.cloud",
                netbirdIp: "100.88.1.9/16",
                status: "Connected",
                os: "linux",
              },
              {
                fqdn: "phone.netbird.cloud",
                netbirdIp: "100.88.1.12",
                status: "Disconnected",
                os: "ios",
              },
            ],
          },
        }),
      );

      assert.deepEqual(status, {
        running: true,
        fqdn: "home-server.netbird.cloud",
        ipv4Address: "100.88.1.5",
        peers: [
          {
            name: "laptop",
            fqdn: "laptop.netbird.cloud",
            ipv4Address: "100.88.1.9",
            online: true,
            os: "linux",
          },
          {
            name: "phone",
            fqdn: "phone.netbird.cloud",
            ipv4Address: "100.88.1.12",
            online: false,
            os: "ios",
          },
        ],
      });
    }),
  );

  it.effect("reads netbird status from CLI spawner", () =>
    readNetbirdStatus.pipe(
      Effect.map((status) => {
        assert.isTrue(status.running);
        assert.equal(status.ipv4Address, "100.88.2.3");
      }),
      Effect.provide(
        Layer.merge(
          Layer.succeed(HostProcess.Platform, "linux"),
          Layer.succeed(
            ChildProcessSpawner.ChildProcessSpawner,
            ChildProcessSpawner.make(() =>
              Effect.succeed(
                mockHandle({
                  stdout: JSON.stringify({
                    management: { connected: true },
                    netbirdIp: "100.88.2.3/16",
                    fqdn: "nas.netbird.selfhosted",
                  }),
                }),
              ),
            ),
          ),
        ),
      ),
    ),
  );

  it("identifies NetBird interfaces only when they carry a CGNAT IPv4 address", () => {
    assert.isTrue(
      isNetbirdInterface("wt0", [{ family: "IPv4", address: "100.88.0.10", internal: false }]),
    );
    assert.isTrue(
      isNetbirdInterface("NetBird", [{ family: "IPv4", address: "100.120.5.2", internal: false }]),
    );
    assert.isFalse(
      isNetbirdInterface("wt0", [{ family: "IPv4", address: "192.168.1.10", internal: false }]),
    );
    assert.isFalse(
      isNetbirdInterface("tailscale0", [
        { family: "IPv4", address: "100.100.100.100", internal: false },
      ]),
    );
  });

  it.effect("parses Tailscale peers alongside Self in parseTailscaleMeshStatus", () =>
    Effect.gen(function* () {
      const status = yield* parseTailscaleMeshStatus(
        JSON.stringify({
          BackendState: "Running",
          Self: {
            DNSName: "laptop.tail.ts.net.",
            TailscaleIPs: ["100.100.1.2"],
          },
          Peer: {
            "nodekey:1": {
              HostName: "mac-mini",
              DNSName: "nolu-home.tail.ts.net.",
              TailscaleIPs: ["100.100.1.10", "fd7a:115c:a1e0::10"],
              Online: true,
              OS: "macos",
            },
          },
        }),
      );

      assert.isTrue(status.running);
      assert.equal(status.magicDnsName, "laptop.tail.ts.net");
      assert.deepEqual(status.peers, [
        {
          name: "nolu-home",
          dnsName: "nolu-home.tail.ts.net",
          ipv4Addresses: ["100.100.1.10"],
          online: true,
          os: "macos",
        },
      ]);
    }),
  );
});
