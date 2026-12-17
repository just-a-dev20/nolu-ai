import {
  DEFAULT_SERVER_SETTINGS,
  EnvironmentId,
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  ThreadId,
} from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  buildAssistantCheckInInput,
  canSavePersonalProfile,
  canScheduleAssistantCheckIn,
  initialPersonalProfile,
  personalProfileFromDraft,
  personalProfileUpdate,
  personalThreadsFor,
  resolvePersonalEnvironment,
  resolvePersonalModelSelection,
  selectDefaultPersonalEnvironment,
  type PersonalEnvironmentCandidate,
} from "./personalThreads.ts";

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

describe("resolvePersonalEnvironment", () => {
  it("drops a picked environment that no longer supports personal threads", () => {
    const laptop = candidate("env-laptop");
    const gone = candidate("env-gone", { scratchWorkspaceRoot: null });
    expect(
      resolvePersonalEnvironment([laptop, gone], null, gone.environmentId)?.environmentId,
    ).toBeUndefined();
    expect(resolvePersonalEnvironment([laptop, gone], null, null)?.environmentId).toBe(
      laptop.environmentId,
    );
  });
});

describe("personalThreadsFor", () => {
  const env = EnvironmentId.make("env");
  const row = (
    title: string,
    options: Partial<{
      kind: "chat" | "dot";
      environmentId: EnvironmentId;
      updatedAt: string;
      pinnedAt: string;
      archivedAt: string;
      deletedAt: string;
    }> = {},
  ) => ({
    environmentId: options.environmentId ?? env,
    title,
    updatedAt: options.updatedAt ?? "2026-01-01T00:00:00.000Z",
    pinnedAt: options.pinnedAt ?? null,
    archivedAt: options.archivedAt ?? null,
    deletedAt: options.deletedAt ?? null,
    source: { personalKind: options.kind ?? "dot" },
  });

  it("keeps the environment's live threads of one kind, pinned first, then newest", () => {
    const rows = [
      row("old", { updatedAt: "2026-01-01T00:00:00.000Z" }),
      row("new", { updatedAt: "2026-02-01T00:00:00.000Z" }),
      row("pinned", { pinnedAt: "2026-01-01T00:00:00.000Z" }),
      row("chat", { kind: "chat" }),
      row("archived", { archivedAt: "2026-01-01T00:00:00.000Z" }),
      row("deleted", { deletedAt: "2026-01-01T00:00:00.000Z" }),
      row("elsewhere", { environmentId: EnvironmentId.make("other") }),
    ];
    expect(personalThreadsFor(rows, env, "dot").map((entry) => entry.title)).toEqual([
      "pinned",
      "new",
      "old",
    ]);
  });
});

describe("personal profiles", () => {
  it("turns memory updates on only for new assistants", () => {
    expect(initialPersonalProfile("dot").allowMemoryUpdates).toBe(true);
    expect(initialPersonalProfile("chat").allowMemoryUpdates).toBe(false);
  });

  it("needs a name and responsibilities for an assistant, nothing for a chat", () => {
    const empty = { name: " ", instructions: "", memory: "", allowMemoryUpdates: true };
    expect(canSavePersonalProfile("dot", empty)).toBe(false);
    expect(canSavePersonalProfile("dot", { ...empty, name: "Ops", instructions: "Watch" })).toBe(
      true,
    );
    expect(canSavePersonalProfile("chat", empty)).toBe(true);
    expect(canSavePersonalProfile("chat", { ...empty, memory: "x".repeat(4001) })).toBe(false);
  });

  it("trims the draft and renames only an assistant", () => {
    const { name, profile } = personalProfileFromDraft("dot", {
      name: " Ops ",
      instructions: " Watch the queue ",
      memory: " ",
      allowMemoryUpdates: false,
    });
    expect(profile).toEqual({
      kind: "dot",
      instructions: "Watch the queue",
      memory: "",
      allowMemoryUpdates: false,
    });
    const thread = { id: ThreadId.make("t"), title: "Old" };
    expect(personalProfileUpdate(thread, name, profile).title).toBe("Ops");
    expect(personalProfileUpdate(thread, "Old", profile)).not.toHaveProperty("title");
    expect(personalProfileUpdate(thread, "Ops", { ...profile, kind: "chat" })).not.toHaveProperty(
      "title",
    );
  });
});

describe("resolvePersonalModelSelection", () => {
  const codex = ProviderInstanceId.make("codex");
  const none = () => null;

  it("prepares a chat before sign-in and respects a disabled Codex instance", () => {
    expect(
      resolvePersonalModelSelection({
        settings: DEFAULT_SERVER_SETTINGS,
        projectId: null,
        configured: null,
        available: none,
      })?.instanceId,
    ).toBe(codex);
    const settings = {
      ...DEFAULT_SERVER_SETTINGS,
      providerInstances: { [codex]: { driver: ProviderDriverKind.make("codex"), enabled: false } },
    };
    expect(
      resolvePersonalModelSelection({
        settings,
        projectId: null,
        configured: { instanceId: codex, model: "old" },
        available: none,
      }),
    ).toBeNull();
  });

  it("prefers the configured model, then the client's available default", () => {
    const configured = { instanceId: ProviderInstanceId.make("claudeAgent"), model: "opus" };
    const available = { instanceId: ProviderInstanceId.make("pi"), model: "m" };
    const base = { settings: DEFAULT_SERVER_SETTINGS, projectId: null };
    expect(resolvePersonalModelSelection({ ...base, configured, available: () => available })).toBe(
      configured,
    );
    expect(
      resolvePersonalModelSelection({ ...base, configured: null, available: () => available }),
    ).toBe(available);
  });
});

describe("buildAssistantCheckInInput", () => {
  const thread = {
    id: ThreadId.make("thread"),
    projectId: ProjectId.make("scratch"),
    modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt" },
    runtimeMode: "approval-required" as const,
    interactionMode: "default" as const,
  };

  it("continues the assistant's thread, queued, with its model and permissions", () => {
    const input = buildAssistantCheckInInput({
      thread,
      prompt: "  Check the inbox\nand summarize  ",
      timeOfDay: "07:30",
      frequency: "weekdays",
      timeZone: "Europe/Berlin",
      catchUp: true,
      creationSource: "mobile",
    });
    expect(input).toMatchObject({
      title: "Check the inbox",
      prompt: "Check the inbox\nand summarize",
      schedule: {
        type: "fixed_time",
        timeOfDay: "07:30",
        weekdays: [1, 2, 3, 4, 5],
        timeZone: "Europe/Berlin",
        catchUp: true,
      },
      threadId: thread.id,
      projectId: thread.projectId,
      threadMode: "continue",
      sendMode: "queue",
      workspaceStrategy: { type: "root" },
      modelSelection: thread.modelSelection,
      runtimeMode: "approval-required",
      interactionMode: "default",
      creationSource: "mobile",
    });
    expect(
      buildAssistantCheckInInput({
        thread,
        prompt: "x",
        timeOfDay: "09:00",
        frequency: "daily",
        creationSource: "web",
      }).schedule,
    ).toEqual({ type: "fixed_time", timeOfDay: "09:00" });
    expect(
      buildAssistantCheckInInput({
        thread,
        prompt: "x",
        timeOfDay: "09:00",
        frequency: "custom",
        expression: "0 9 * * 1-5",
        timeZone: "UTC",
        catchUp: true,
        creationSource: "web",
      }).schedule,
    ).toEqual({ type: "cron", expression: "0 9 * * 1-5", timeZone: "UTC", catchUp: true });
  });

  it("refuses an empty prompt, bad time, bad cron, or bad time zone", () => {
    expect(
      canScheduleAssistantCheckIn({ prompt: "Check", frequency: "daily", timeOfDay: "09:00" }),
    ).toBe(true);
    expect(
      canScheduleAssistantCheckIn({ prompt: " ", frequency: "daily", timeOfDay: "09:00" }),
    ).toBe(false);
    expect(
      canScheduleAssistantCheckIn({ prompt: "Check", frequency: "daily", timeOfDay: "9:00" }),
    ).toBe(false);
    expect(
      canScheduleAssistantCheckIn({ prompt: "Check", frequency: "daily", timeOfDay: "24:00" }),
    ).toBe(false);
    expect(
      canScheduleAssistantCheckIn({
        prompt: "Check",
        frequency: "custom",
        timeOfDay: "09:00",
        expression: "0 9 * * 1-5",
        timeZone: "Europe/Berlin",
        requireValidTimeZone: true,
      }),
    ).toBe(true);
    expect(
      canScheduleAssistantCheckIn({
        prompt: "Check",
        frequency: "custom",
        timeOfDay: "09:00",
        expression: "bad cron",
      }),
    ).toBe(false);
    expect(
      canScheduleAssistantCheckIn({
        prompt: "Check",
        frequency: "daily",
        timeOfDay: "09:00",
        timeZone: "+02:00",
        requireValidTimeZone: true,
      }),
    ).toBe(false);
  });
});
