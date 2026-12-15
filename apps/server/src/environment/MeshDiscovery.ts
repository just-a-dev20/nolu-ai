import {
  ExecutionEnvironmentDescriptor,
  type MeshDiscoveredEnvironment,
  type MeshDiscoveredPeer,
  type MeshDiscoveryResult,
  type MeshLocalNetworkStatus,
} from "@t3tools/contracts";
import {
  buildTailscaleHttpsBaseUrl,
  readNetbirdStatus,
  readTailscaleMeshStatus,
} from "@t3tools/tailscale";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as HostProcess from "@t3tools/shared/HostProcess";
import * as ServerConfig from "../config.ts";
import * as ServerEnvironment from "./ServerEnvironment.ts";

const WELL_KNOWN_ENVIRONMENT_PATH = "/.well-known/t3/environment";
const MESH_STATUS_TIMEOUT = Duration.seconds(4);
const MESH_PEER_PROBE_TIMEOUT = Duration.millis(1_500);
const MAX_PROBED_PEERS = 32;
const PEER_PROBE_CONCURRENCY = 6;
const DEFAULT_MESH_SERVER_PORT = 3773;

export class MeshDiscovery extends Context.Service<
  MeshDiscovery,
  {
    readonly discover: Effect.Effect<MeshDiscoveryResult>;
  }
>()("t3/environment/MeshDiscovery") {}

function candidateBaseUrlsForPeer(
  peer: Omit<MeshDiscoveredPeer, "environment">,
  probePorts: ReadonlyArray<number>,
): ReadonlyArray<string> {
  const urls: Array<string> = [];
  if (peer.network === "tailscale" && peer.hostname) {
    urls.push(buildTailscaleHttpsBaseUrl({ magicDnsName: peer.hostname }));
  }
  for (const port of probePorts) {
    for (const address of peer.addresses) {
      urls.push(`http://${address}:${port}/`);
    }
  }
  return [...new Set(urls)];
}

function peerSortRank(peer: MeshDiscoveredPeer): number {
  if (peer.environment?.alwaysOnServer === true) return 0;
  if (peer.environment !== null) return 1;
  if (peer.online) return 2;
  return 3;
}

const make = Effect.gen(function* () {
  const config = yield* ServerConfig.ServerConfig;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const httpClient = yield* HttpClient.HttpClient;
  const platform = yield* HostProcess.Platform;
  const serverEnvironment = yield* ServerEnvironment.ServerEnvironment;

  const probeEndpoint = Effect.fnUntraced(function* (baseUrl: string) {
    const url = new URL(WELL_KNOWN_ENVIRONMENT_PATH, baseUrl);
    return yield* httpClient.execute(HttpClientRequest.get(url.toString())).pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap(HttpClientResponse.schemaBodyJson(ExecutionEnvironmentDescriptor)),
      Effect.timeoutOption(MESH_PEER_PROBE_TIMEOUT),
      Effect.orElseSucceed(() => Option.none<ExecutionEnvironmentDescriptor>()),
      // A peer must answer itself; a redirect could point the probe outside the mesh.
      Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" }),
    );
  });

  const probePeer = Effect.fnUntraced(function* (
    peer: Omit<MeshDiscoveredPeer, "environment">,
    probePorts: ReadonlyArray<number>,
  ): Effect.fn.Return<MeshDiscoveredPeer> {
    if (!peer.online) {
      return { ...peer, environment: null };
    }
    const candidates = candidateBaseUrlsForPeer(peer, probePorts);
    for (const baseUrl of candidates) {
      const descriptor = yield* probeEndpoint(baseUrl);
      if (Option.isNone(descriptor)) continue;
      if (descriptor.value.environmentId === (yield* serverEnvironment.getEnvironmentId)) {
        return { ...peer, environment: null };
      }
      const environment: MeshDiscoveredEnvironment = {
        environmentId: descriptor.value.environmentId,
        label: descriptor.value.label,
        serverVersion: descriptor.value.serverVersion,
        ...(descriptor.value.alwaysOn === undefined ? {} : { alwaysOn: descriptor.value.alwaysOn }),
        ...(descriptor.value.alwaysOnServer === undefined
          ? {}
          : { alwaysOnServer: descriptor.value.alwaysOnServer }),
        httpBaseUrl: baseUrl,
      };
      return { ...peer, environment };
    }
    return { ...peer, environment: null };
  });

  const discover = Effect.fn("MeshDiscovery.discover")(
    function* (): Effect.fn.Return<MeshDiscoveryResult> {
      const [tailscaleStatus, netbirdStatus] = yield* Effect.all(
        [
          readTailscaleMeshStatus.pipe(
            Effect.timeoutOption(MESH_STATUS_TIMEOUT),
            Effect.map(Option.getOrNull),
            Effect.orElseSucceed(() => null),
            Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
            Effect.provideService(HostProcess.Platform, platform),
          ),
          readNetbirdStatus.pipe(
            Effect.timeoutOption(MESH_STATUS_TIMEOUT),
            Effect.map(Option.getOrNull),
            Effect.orElseSucceed(() => null),
            Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
            Effect.provideService(HostProcess.Platform, platform),
          ),
        ],
        { concurrency: "unbounded" },
      );

      const networks: Array<MeshLocalNetworkStatus> = [
        {
          kind: "tailscale",
          available: tailscaleStatus !== null,
          running: tailscaleStatus?.running === true,
          hostname: tailscaleStatus?.magicDnsName ?? null,
          addresses: tailscaleStatus ? [...tailscaleStatus.tailnetIpv4Addresses] : [],
        },
        {
          kind: "netbird",
          available: netbirdStatus !== null,
          running: netbirdStatus?.running === true,
          hostname: netbirdStatus?.fqdn ?? null,
          addresses: netbirdStatus?.ipv4Address ? [netbirdStatus.ipv4Address] : [],
        },
      ];

      const rawPeers: Array<Omit<MeshDiscoveredPeer, "environment">> = [];
      if (tailscaleStatus?.running === true) {
        for (const peer of tailscaleStatus.peers) {
          rawPeers.push({
            network: "tailscale",
            name: peer.name,
            hostname: peer.dnsName,
            addresses: [...peer.ipv4Addresses],
            online: peer.online,
            os: peer.os,
          });
        }
      }
      if (netbirdStatus?.running === true) {
        for (const peer of netbirdStatus.peers) {
          rawPeers.push({
            network: "netbird",
            name: peer.name,
            hostname: peer.fqdn,
            addresses: peer.ipv4Address ? [peer.ipv4Address] : [],
            online: peer.online,
            os: peer.os,
          });
        }
      }

      // Prefer online peers when capping probes so large meshes still check reachable hosts first.
      const sortedCandidates = rawPeers.toSorted(
        (left, right) =>
          Number(right.online) - Number(left.online) || left.name.localeCompare(right.name),
      );
      const probePorts =
        config.port > 0 && config.port !== DEFAULT_MESH_SERVER_PORT
          ? [DEFAULT_MESH_SERVER_PORT, config.port]
          : [DEFAULT_MESH_SERVER_PORT];
      const toProbe = sortedCandidates.slice(0, MAX_PROBED_PEERS);
      const overflow = sortedCandidates
        .slice(MAX_PROBED_PEERS)
        .map((peer): MeshDiscoveredPeer => ({ ...peer, environment: null }));

      const probed = yield* Effect.forEach(toProbe, (peer) => probePeer(peer, probePorts), {
        concurrency: PEER_PROBE_CONCURRENCY,
      });

      const peers = [...probed, ...overflow].toSorted(
        (left, right) =>
          peerSortRank(left) - peerSortRank(right) || left.name.localeCompare(right.name),
      );

      return { networks, peers };
    },
  );

  return MeshDiscovery.of({ discover: discover() });
});

export const layer = Layer.effect(MeshDiscovery, make);
