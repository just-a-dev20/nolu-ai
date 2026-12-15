import type { EnvironmentId } from "@t3tools/contracts";

export interface PersonalEnvironmentCandidate {
  readonly environmentId: EnvironmentId;
  readonly connection: { readonly phase: string };
  readonly serverConfig: {
    readonly scratchWorkspaceRoot?: string | null | undefined;
    readonly environment: {
      readonly alwaysOnServer?: boolean | undefined;
      readonly capabilities: {
        readonly personalThreads?: boolean | undefined;
      };
    };
  } | null;
}

export function isSupportedPersonalEnvironment(entry: PersonalEnvironmentCandidate): boolean {
  return (
    entry.serverConfig?.environment.capabilities.personalThreads === true &&
    entry.serverConfig.scratchWorkspaceRoot != null
  );
}

export function isMarkedAlwaysOnServer(
  entry: Pick<PersonalEnvironmentCandidate, "serverConfig"> | null | undefined,
): boolean {
  return entry?.serverConfig?.environment.alwaysOnServer === true;
}

/** Prefers a connected marked Server, then any marked Server, then primary, then first supported. */
export function selectDefaultPersonalEnvironment<T extends PersonalEnvironmentCandidate>(
  environments: ReadonlyArray<T>,
  primaryId: EnvironmentId | null,
): T | undefined {
  const supported = environments.filter(isSupportedPersonalEnvironment);
  if (supported.length === 0) return undefined;

  const connectedServers = supported.filter(
    (entry) => entry.connection.phase === "connected" && isMarkedAlwaysOnServer(entry),
  );
  if (connectedServers.length > 0) {
    return (
      connectedServers.find((entry) => entry.environmentId === primaryId) ?? connectedServers[0]
    );
  }

  const anyServer = supported.find(isMarkedAlwaysOnServer);
  if (anyServer) return anyServer;

  return supported.find((entry) => entry.environmentId === primaryId) ?? supported[0];
}
