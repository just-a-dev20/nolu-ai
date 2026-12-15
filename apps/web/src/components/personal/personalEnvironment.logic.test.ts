import { EnvironmentId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  selectDefaultPersonalEnvironment,
  type PersonalEnvironmentCandidate,
} from "./personalEnvironment.logic";

function candidate(
  id: string,
  options: {
    readonly phase?: string;
    readonly alwaysOnServer?: boolean;
    readonly personalThreads?: boolean;
    readonly scratchWorkspaceRoot?: string | null;
  } = {},
): PersonalEnvironmentCandidate {
  return {
    environmentId: EnvironmentId.make(id),
    connection: { phase: options.phase ?? "connected" },
    serverConfig: {
      scratchWorkspaceRoot:
        options.scratchWorkspaceRoot === undefined ? "/scratch" : options.scratchWorkspaceRoot,
      environment: {
        ...(options.alwaysOnServer === undefined ? {} : { alwaysOnServer: options.alwaysOnServer }),
        capabilities: {
          personalThreads: options.personalThreads ?? true,
        },
      },
    },
  };
}

describe("selectDefaultPersonalEnvironment", () => {
  it("prefers a connected remote marked Server over an unmarked local primary", () => {
    const laptop = candidate("env-laptop", { alwaysOnServer: false });
    const homeServer = candidate("env-server", { alwaysOnServer: true });
    expect(
      selectDefaultPersonalEnvironment([laptop, homeServer], laptop.environmentId)?.environmentId,
    ).toBe(homeServer.environmentId);
  });

  it("keeps primary when the primary itself is also marked as a Server", () => {
    const primaryServer = candidate("env-primary", { alwaysOnServer: true });
    const remoteServer = candidate("env-remote", { alwaysOnServer: true });
    expect(
      selectDefaultPersonalEnvironment([primaryServer, remoteServer], primaryServer.environmentId)
        ?.environmentId,
    ).toBe(primaryServer.environmentId);
  });

  it("falls back to primary when no environment is marked as Server", () => {
    const other = candidate("env-other");
    const primary = candidate("env-primary");
    expect(
      selectDefaultPersonalEnvironment([other, primary], primary.environmentId)?.environmentId,
    ).toBe(primary.environmentId);
  });

  it("ignores environments without personalThreads or scratchWorkspaceRoot", () => {
    const unsupported = candidate("env-server", {
      alwaysOnServer: true,
      scratchWorkspaceRoot: null,
    });
    const laptop = candidate("env-laptop");
    expect(selectDefaultPersonalEnvironment([unsupported, laptop], null)?.environmentId).toBe(
      laptop.environmentId,
    );
  });
});
