import { EnvironmentId } from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import { HttpClient, HttpClientResponse } from "effect/http";
import { ChildProcessSpawner } from "effect/process";

import * as ServerConfig from "../config.ts";
import * as MeshDiscovery from "./MeshDiscovery.ts";
import * as ServerEnvironment from "./ServerEnvironment.ts";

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

describe("MeshDiscovery", () => {
  it.effect("discovers Tailscale and NetBird peers and prioritizes marked Nolu servers", () =>
    Effect.gen(function* () {
      const discovery = yield* MeshDiscovery.MeshDiscovery;
      const result = yield* discovery.discover;

      assert.deepEqual(result.networks, [
        {
          kind: "tailscale",
          available: true,
          running: true,
          hostname: "laptop.tail.ts.net",
          addresses: ["100.100.1.2"],
        },
        {
          kind: "netbird",
          available: true,
          running: true,
          hostname: "laptop.netbird.cloud",
          addresses: ["100.88.1.2"],
        },
      ]);

      assert.equal(result.peers.length, 3);
      assert.equal(result.peers[0]?.name, "home-server");
      assert.equal(result.peers[0]?.network, "netbird");
      assert.isTrue(result.peers[0]?.environment?.alwaysOnServer);
      assert.equal(result.peers[0]?.environment?.httpBaseUrl, "http://100.88.1.10:3773/");

      assert.equal(result.peers[1]?.name, "studio-mac");
      assert.equal(result.peers[1]?.network, "tailscale");
      assert.isFalse(result.peers[1]?.environment?.alwaysOnServer);
      assert.equal(result.peers[1]?.environment?.httpBaseUrl, "https://studio-mac.tail.ts.net/");

      assert.equal(result.peers[2]?.name, "nas-offline");
      assert.isNull(result.peers[2]?.environment);
    }).pipe(
      Effect.provide(
        MeshDiscovery.layer.pipe(
          Layer.provide(
            Layer.mergeAll(
              Layer.succeed(HostProcess.Platform, "linux"),
              Layer.succeed(ServerConfig.ServerConfig, {
                port: 3773,
              } as ServerConfig.ServerConfig["Service"]),
              Layer.succeed(ServerEnvironment.ServerEnvironment, {
                getEnvironmentId: Effect.succeed(EnvironmentId.make("env-local")),
                getDescriptor: Effect.die("unused"),
              }),
              Layer.succeed(
                ChildProcessSpawner.ChildProcessSpawner,
                ChildProcessSpawner.make((command) => {
                  const cmd = command as unknown as { readonly command: string };
                  if (cmd.command === "tailscale") {
                    return Effect.succeed(
                      mockHandle({
                        stdout: JSON.stringify({
                          BackendState: "Running",
                          Self: {
                            DNSName: "laptop.tail.ts.net.",
                            TailscaleIPs: ["100.100.1.2"],
                          },
                          Peer: {
                            "node:1": {
                              HostName: "studio-mac",
                              DNSName: "studio-mac.tail.ts.net.",
                              TailscaleIPs: ["100.100.1.20"],
                              Online: true,
                              OS: "macos",
                            },
                            "node:2": {
                              HostName: "nas-offline",
                              DNSName: "nas-offline.tail.ts.net.",
                              TailscaleIPs: ["100.100.1.21"],
                              Online: false,
                              OS: "linux",
                            },
                          },
                        }),
                      }),
                    );
                  }
                  if (cmd.command === "netbird") {
                    return Effect.succeed(
                      mockHandle({
                        stdout: JSON.stringify({
                          management: { connected: true },
                          netbirdIp: "100.88.1.2/16",
                          fqdn: "laptop.netbird.cloud",
                          peers: {
                            details: [
                              {
                                fqdn: "home-server.netbird.cloud",
                                netbirdIp: "100.88.1.10/16",
                                status: "Connected",
                                os: "linux",
                              },
                            ],
                          },
                        }),
                      }),
                    );
                  }
                  return Effect.succeed(mockHandle({ code: 1 }));
                }),
              ),
              Layer.succeed(
                HttpClient.HttpClient,
                HttpClient.make((request) => {
                  if (request.url === "https://studio-mac.tail.ts.net/.well-known/t3/environment") {
                    return Effect.succeed(
                      HttpClientResponse.fromWeb(
                        request,
                        Response.json({
                          environmentId: "env-studio",
                          label: "Studio Mac",
                          platform: { os: "darwin", arch: "arm64" },
                          serverVersion: "0.2.0",
                          alwaysOnServer: false,
                          capabilities: { repositoryIdentity: true },
                        }),
                      ),
                    );
                  }
                  if (request.url === "http://100.88.1.10:3773/.well-known/t3/environment") {
                    return Effect.succeed(
                      HttpClientResponse.fromWeb(
                        request,
                        Response.json({
                          environmentId: "env-home-server",
                          label: "Home Server",
                          platform: { os: "linux", arch: "x64" },
                          serverVersion: "0.2.0",
                          alwaysOn: true,
                          alwaysOnServer: true,
                          capabilities: { repositoryIdentity: true },
                        }),
                      ),
                    );
                  }
                  return Effect.succeed(
                    HttpClientResponse.fromWeb(request, new Response(null, { status: 404 })),
                  );
                }),
              ),
            ),
          ),
        ),
      ),
    ),
  );
});
