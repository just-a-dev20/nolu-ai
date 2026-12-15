import {
  EnvironmentId,
  type MeshDiscoveredPeer,
  type MeshLocalNetworkStatus,
} from "@t3tools/contracts";
import { connectionRoutes, routeHttpBaseUrl } from "@t3tools/client-runtime/connection";
import { NetworkIcon, RefreshCwIcon, ServerIcon } from "lucide-react";
import { Plural, T, useGT, useMessages, Var } from "gt-react";

import type { EnvironmentPresentation } from "~/state/environments";
import type { AddEnvironmentPrefill } from "~/state/linkedThreadView";
import { useEnvironmentQuery } from "~/state/query";
import { serverEnvironment } from "~/state/server";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

function networkDisplayName(kind: MeshLocalNetworkStatus["kind"]): string {
  return kind === "tailscale" ? "Tailscale" : "NetBird";
}

function normalizedOrigin(url: string): string {
  return url.replace(/\/+$/u, "").toLowerCase();
}

function hasSavedRouteUrl(environment: EnvironmentPresentation, url: string): boolean {
  const target = normalizedOrigin(url);
  return connectionRoutes(environment.entry).some((route) => {
    const routeUrl = routeHttpBaseUrl(route);
    return routeUrl !== null && normalizedOrigin(routeUrl) === target;
  });
}

function peerDefaultHost(peer: MeshDiscoveredPeer): string | null {
  if (peer.environment) return peer.environment.httpBaseUrl;
  if (peer.hostname) {
    return peer.network === "tailscale"
      ? `https://${peer.hostname}/`
      : `http://${peer.hostname}:3773/`;
  }
  const address = peer.addresses[0];
  return address ? `http://${address}:3773/` : null;
}

export function MeshDiscoverySection({
  hostEnvironmentId,
  environments,
  onPairPeer,
  onAddRoute,
}: {
  readonly hostEnvironmentId: EnvironmentId;
  readonly environments: ReadonlyArray<EnvironmentPresentation>;
  readonly onPairPeer: (prefill: AddEnvironmentPrefill) => void;
  readonly onAddRoute: (target: EnvironmentPresentation, host: string) => void;
}) {
  const gt = useGT();
  const messages = useMessages();
  const searchableSetting = useSearchableSetting();
  const discovery = useEnvironmentQuery(
    serverEnvironment.discoverMeshPeers({ environmentId: hostEnvironmentId, input: {} }),
    messages,
  );
  const networks = discovery.data?.networks ?? [];
  const peers = discovery.data?.peers ?? [];
  const activeNetworks = networks.filter((network) => network.running);
  const noluPeers = peers.filter((peer) => peer.environment !== null);
  const otherOnlinePeers = peers.filter((peer) => peer.environment === null && peer.online);
  const byEnvironmentId = new Map(environments.map((entry) => [entry.environmentId, entry]));

  const summaryText = (() => {
    if (discovery.isPending && discovery.data === null) {
      return gt`Checking Tailscale and NetBird on this machine…`;
    }
    if (activeNetworks.length === 0) {
      return gt`No active Tailscale or NetBird mesh detected on this machine. Join a tailnet or NetBird network to discover always-on servers without a cloud relay.`;
    }
    return activeNetworks
      .map((network) => {
        const identity = network.hostname ?? network.addresses[0] ?? gt`Connected`;
        return `${networkDisplayName(network.kind)}: ${identity}`;
      })
      .join(" · ");
  })();

  return (
    <SettingsSection
      {...searchableSetting("mesh-discovery")}
      title={gt`Tailscale & NetBird mesh`}
      icon={<NetworkIcon aria-hidden className="size-4" />}
      headerAction={
        <Button
          size="xs"
          variant="ghost-muted"
          disabled={discovery.isPending}
          onClick={() => discovery.refresh()}
        >
          <RefreshCwIcon className="size-3" />
          {discovery.isPending ? gt`Scanning…` : gt`Scan mesh`}
        </Button>
      }
    >
      <SettingsRow
        title={gt`Mesh status`}
        description={summaryText}
        status={
          discovery.error ? <span className="block text-destructive">{discovery.error}</span> : null
        }
      />
      {noluPeers.map((peer) => {
        const discovered = peer.environment!;
        const peerEnvId = EnvironmentId.make(discovered.environmentId);
        const saved = byEnvironmentId.get(peerEnvId);
        const alreadyHasRoute =
          saved !== undefined && hasSavedRouteUrl(saved, discovered.httpBaseUrl);
        return (
          <SettingsRow
            key={`${peer.network}:${discovered.environmentId}:${discovered.httpBaseUrl}`}
            title={
              <span className="flex flex-wrap items-center gap-1.5">
                <span>{discovered.label}</span>
                {discovered.alwaysOnServer === true ? (
                  <Badge variant="info">
                    <ServerIcon className="size-3" />
                    <T>Server</T>
                  </Badge>
                ) : null}
                <Badge variant="outline">{networkDisplayName(peer.network)}</Badge>
              </span>
            }
            description={discovered.httpBaseUrl}
            control={
              saved ? (
                alreadyHasRoute ? (
                  <Badge variant="secondary">
                    <T>Saved</T>
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onAddRoute(saved, discovered.httpBaseUrl)}
                  >
                    <T>Add route</T>
                  </Button>
                )
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onPairPeer({
                      environmentId: peerEnvId,
                      label: discovered.label,
                      host: discovered.httpBaseUrl,
                    })
                  }
                >
                  <T>Pair…</T>
                </Button>
              )
            }
          />
        );
      })}
      {activeNetworks.length > 0 && noluPeers.length === 0 && !discovery.isPending ? (
        <SettingsRow
          title={gt`No Nolu servers found on the mesh`}
          description={
            otherOnlinePeers.length > 0 ? (
              <T>
                Found{" "}
                <Plural
                  n={otherOnlinePeers.length}
                  one={
                    <>
                      <Var>{otherOnlinePeers.length}</Var> online mesh peer
                    </>
                  }
                >
                  <Var>{otherOnlinePeers.length}</Var> online mesh peers
                </Plural>
                , none answering on the default Nolu port. Enable network access or Tailscale HTTPS
                on a machine and mark it as a Server, or pair its address manually.
              </T>
            ) : (
              <T>
                Mark another machine on your Tailscale or NetBird network as a Server and enable
                network access so it appears here.
              </T>
            )
          }
        />
      ) : null}
      {otherOnlinePeers.length > 0 ? (
        <details className="group px-3 py-2 sm:px-4">
          <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <T>
              Other online mesh peers (<Var>{otherOnlinePeers.length}</Var>)
            </T>
          </summary>
          <div className="mt-2 divide-y divide-border/50 rounded-lg border border-border/60">
            {otherOnlinePeers.map((peer) => {
              const host = peerDefaultHost(peer);
              return (
                <div
                  key={`${peer.network}:${peer.name}:${peer.addresses.join(",")}`}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {peer.name}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {networkDisplayName(peer.network)}
                      </span>
                    </p>
                    <p className="truncate text-muted-foreground">
                      {peer.hostname ?? peer.addresses[0] ?? gt`Online`}
                    </p>
                  </div>
                  {host ? (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() =>
                        onPairPeer({
                          label: peer.name,
                          host,
                        })
                      }
                    >
                      <T>Pair…</T>
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </details>
      ) : null}
    </SettingsSection>
  );
}
