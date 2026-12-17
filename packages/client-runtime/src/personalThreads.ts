import {
  DEFAULT_MODEL,
  isScheduleCronExpression,
  isScheduleTimeZone,
  ProviderInstanceId,
  resolveProjectProviderInstanceEnabled,
  type EnvironmentId,
  type ModelSelection,
  type OrchestrationV2CreationSource,
  type PersonalThreadProfile,
  type ProjectId,
  type ProviderInteractionMode,
  type RuntimeMode,
  type ScheduledTaskUpsertInput,
  type ServerSettings,
  type ThreadId,
} from "@t3tools/contracts";

/** "chat" for a Chat, "dot" for an Assistant. */
export type PersonalKind = PersonalThreadProfile["kind"];

export const PERSONAL_NAME_MAX_LENGTH = 80;
/** The server's limit for both instructions and memory. */
export const PERSONAL_PROFILE_TEXT_MAX_LENGTH = 4000;
export const ASSISTANT_CHECK_IN_PROMPT_MAX_LENGTH = 4000;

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

/** The picked environment while it still supports personal threads, else the default one. */
export function resolvePersonalEnvironment<T extends PersonalEnvironmentCandidate>(
  environments: ReadonlyArray<T>,
  primaryId: EnvironmentId | null,
  picked: EnvironmentId | null,
): T | undefined {
  return picked === null
    ? selectDefaultPersonalEnvironment(environments, primaryId)
    : environments.find(
        (entry) => entry.environmentId === picked && isSupportedPersonalEnvironment(entry),
      );
}

export interface PersonalThreadListEntry {
  readonly environmentId: EnvironmentId;
  readonly title: string;
  readonly updatedAt: string;
  readonly pinnedAt: string | null;
  readonly archivedAt: string | null;
  readonly deletedAt: string | null;
  readonly source: { readonly personalKind?: PersonalKind | undefined };
}

/** The environment's live chats or assistants, pinned first, then most recently updated. */
export function personalThreadsFor<T extends PersonalThreadListEntry>(
  threads: ReadonlyArray<T>,
  environmentId: EnvironmentId,
  kind: PersonalKind,
): T[] {
  return threads
    .filter(
      (thread) =>
        thread.environmentId === environmentId &&
        thread.source.personalKind === kind &&
        !thread.deletedAt &&
        !thread.archivedAt,
    )
    .sort(
      (a, b) =>
        Number(!!b.pinnedAt) - Number(!!a.pinnedAt) || b.updatedAt.localeCompare(a.updatedAt),
    );
}

export function filterPersonalThreadsByName<T extends { readonly title: string }>(
  threads: ReadonlyArray<T>,
  query: string,
): ReadonlyArray<T> {
  const needle = query.trim().toLowerCase();
  return needle ? threads.filter((thread) => thread.title.toLowerCase().includes(needle)) : threads;
}

/** New assistants keep their own memory; chats stay opt-in. */
export function initialPersonalProfile(kind: PersonalKind): PersonalThreadProfile {
  return { kind, instructions: "", memory: "", allowMemoryUpdates: kind === "dot" };
}

export interface PersonalProfileDraft {
  readonly name: string;
  readonly instructions: string;
  readonly memory: string;
  readonly allowMemoryUpdates: boolean;
}

export function personalProfileDraft(
  profile: PersonalThreadProfile,
  name: string,
): PersonalProfileDraft {
  return {
    name,
    instructions: profile.instructions,
    memory: profile.memory,
    allowMemoryUpdates: profile.allowMemoryUpdates === true,
  };
}

/** An assistant needs a name and responsibilities; chat preferences may stay empty. */
export function canSavePersonalProfile(kind: PersonalKind, draft: PersonalProfileDraft): boolean {
  if (
    draft.name.length > PERSONAL_NAME_MAX_LENGTH ||
    draft.instructions.length > PERSONAL_PROFILE_TEXT_MAX_LENGTH ||
    draft.memory.length > PERSONAL_PROFILE_TEXT_MAX_LENGTH
  ) {
    return false;
  }
  return kind !== "dot" || (draft.name.trim() !== "" && draft.instructions.trim() !== "");
}

export function personalProfileFromDraft(
  kind: PersonalKind,
  draft: PersonalProfileDraft,
): { readonly name: string; readonly profile: PersonalThreadProfile } {
  return {
    name: draft.name.trim(),
    profile: {
      kind,
      instructions: draft.instructions.trim(),
      memory: draft.memory.trim(),
      allowMemoryUpdates: draft.allowMemoryUpdates,
    },
  };
}

/**
 * The `updateMetadata` input that saves an edited profile. Only an assistant's name is its
 * title; a chat keeps the title its conversation got.
 */
export function personalProfileUpdate(
  thread: { readonly id: ThreadId; readonly title: string },
  name: string,
  profile: PersonalThreadProfile,
): {
  readonly threadId: ThreadId;
  readonly personal: PersonalThreadProfile;
  readonly title?: string;
} {
  return {
    threadId: thread.id,
    personal: profile,
    ...(profile.kind === "dot" && name !== "" && name !== thread.title ? { title: name } : {}),
  };
}

/**
 * Creating a personal thread does not run a model. Before sign-in, let the composer offer its
 * normal Codex setup instead of discarding the user's import or profile. `available` is the
 * client's own default for the scratch project, when it has one.
 */
export function resolvePersonalModelSelection(input: {
  readonly settings: ServerSettings;
  readonly projectId: ProjectId | null;
  readonly configured: ModelSelection | null;
  readonly available: () => ModelSelection | null;
}): ModelSelection | null {
  const { settings, projectId, configured } = input;
  if (
    configured &&
    resolveProjectProviderInstanceEnabled(settings, projectId, configured.instanceId)
  ) {
    return configured;
  }
  const available = input.available();
  if (available) return available;
  const instanceId = ProviderInstanceId.make("codex");
  return resolveProjectProviderInstanceEnabled(settings, projectId, instanceId)
    ? { instanceId, model: DEFAULT_MODEL }
    : null;
}

export type AssistantCheckInFrequency = "daily" | "weekdays" | "custom";

export const DEFAULT_ASSISTANT_CHECK_IN_TIME = "09:00";
export const DEFAULT_ASSISTANT_CHECK_IN_CRON = "0 9 * * 1-5";

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

export function deviceTimeZone(): string | undefined {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === "string" && isScheduleTimeZone(zone) ? zone : undefined;
  } catch {
    return undefined;
  }
}

export function isValidCheckInTime(value: string): boolean {
  return TIME_OF_DAY.test(value.trim());
}

export function canScheduleAssistantCheckIn(input: {
  readonly prompt: string;
  readonly frequency: AssistantCheckInFrequency;
  readonly timeOfDay: string;
  readonly expression?: string;
  readonly timeZone?: string;
  readonly requireValidTimeZone?: boolean;
}): boolean {
  if (input.prompt.trim() === "" || input.prompt.length > ASSISTANT_CHECK_IN_PROMPT_MAX_LENGTH) {
    return false;
  }
  const scheduleValid =
    input.frequency === "custom"
      ? isScheduleCronExpression((input.expression ?? "").trim())
      : isValidCheckInTime(input.timeOfDay);
  if (!scheduleValid) return false;
  if (input.requireValidTimeZone) {
    return isScheduleTimeZone((input.timeZone ?? "").trim());
  }
  return true;
}

/**
 * A daily, weekday, or custom cron check-in that continues the assistant's own thread,
 * queued behind any turn still running, with the thread's current model and permissions.
 */
export function buildAssistantCheckInInput(input: {
  readonly thread: {
    readonly id: ThreadId;
    readonly projectId: ProjectId;
    readonly modelSelection: ModelSelection;
    readonly runtimeMode: RuntimeMode;
    readonly interactionMode: ProviderInteractionMode;
  };
  readonly prompt: string;
  readonly timeOfDay: string;
  readonly frequency: AssistantCheckInFrequency;
  readonly expression?: string;
  readonly timeZone?: string;
  readonly catchUp?: boolean;
  readonly creationSource: OrchestrationV2CreationSource;
}): ScheduledTaskUpsertInput {
  const prompt = input.prompt.trim();
  const { thread } = input;
  const trimmedZone = input.timeZone?.trim();
  const wallClock = {
    ...(trimmedZone !== undefined && trimmedZone !== "" ? { timeZone: trimmedZone } : {}),
    ...(input.catchUp !== undefined ? { catchUp: input.catchUp } : {}),
  };
  return {
    title: prompt.split("\n")[0]!.slice(0, 80).trim(),
    prompt,
    enabled: true,
    schedule:
      input.frequency === "custom"
        ? {
            type: "cron",
            expression: (input.expression ?? "").trim(),
            ...wallClock,
          }
        : {
            type: "fixed_time",
            timeOfDay: input.timeOfDay.trim(),
            ...(input.frequency === "weekdays" ? { weekdays: [1, 2, 3, 4, 5] } : {}),
            ...wallClock,
          },
    projectId: thread.projectId,
    threadId: thread.id,
    threadMode: "continue",
    sendMode: "queue",
    workspaceStrategy: { type: "root" },
    modelSelection: thread.modelSelection,
    runtimeMode: thread.runtimeMode,
    interactionMode: thread.interactionMode,
    creationSource: input.creationSource,
  };
}
