import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT, Var } from "gt-react";
import {
  ArrowUpRightIcon,
  BotIcon,
  BrainIcon,
  MessagesSquareIcon,
  PlusIcon,
  ServerIcon,
} from "lucide-react";
import {
  AuthOrchestrationOperateScope,
  type ChatHistory,
  type EnvironmentId,
  type PersonalThreadProfile,
} from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";

import { isElectron } from "~/env";
import { useScratchProject } from "~/hooks/useScratchProject";
import { newThreadId } from "~/lib/utils";
import { workspaceAreaProps } from "~/lib/workspaceFocus";
import { resolvePersonalModelSelection } from "~/providerInstances";
import { useQuietThreadShells } from "~/state/entities";
import {
  readEnvironmentProviders,
  useEnvironments,
  usePrimaryEnvironmentId,
  type EnvironmentPresentation,
} from "~/state/environments";
import { useEnvironmentScope } from "~/state/session";
import { threadEnvironment } from "~/state/threads";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import { WorkspacePageContainer } from "../WorkspacePageContainer";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { SidebarInset } from "../ui/sidebar";
import { toastManager } from "../ui/toast";
import { AssistantActivity, AssistantSchedule } from "./AssistantSchedule";
import { ChatImportDialog } from "./ChatImportDialog";
import { ProfileDialog } from "./ProfileDialog";
import { SharedMemoryDialog } from "./SharedMemoryDialog";
import {
  isMarkedAlwaysOnServer,
  isSupportedPersonalEnvironment,
  selectDefaultPersonalEnvironment,
} from "./personalEnvironment.logic";

type Kind = PersonalThreadProfile["kind"];

export function PersonalPage({ kind }: { kind: Kind }) {
  const gt = useGT();
  const { environments } = useEnvironments();
  const primary = usePrimaryEnvironmentId();
  const [picked, setPicked] = useState<EnvironmentId | null>(null);
  const supported = environments.filter(isSupportedPersonalEnvironment);
  const target =
    picked === null
      ? selectDefaultPersonalEnvironment(environments, primary)
      : supported.find((entry) => entry.environmentId === picked);
  const title = kind === "dot" ? gt`Assistants` : gt`Chats`;
  return (
    <SidebarInset {...workspaceAreaProps(kind, 1, title)} className="h-dvh min-h-0 overflow-hidden">
      <WorkspacePageHeader electron={isElectron}>
        <h1 className="flex-1 text-sm font-medium">{title}</h1>
        {target && isMarkedAlwaysOnServer(target) && supported.length <= 1 ? (
          <Badge variant="info" size="sm">
            <ServerIcon className="size-3" />
            <T>Server</T>
          </Badge>
        ) : null}
        {supported.length > 1 || (picked && !target) ? (
          <div className="max-w-[55%] [-webkit-app-region:no-drag]">
            <Select value={target?.environmentId ?? null} onValueChange={(id) => setPicked(id)}>
              <SelectTrigger size="sm" aria-label={gt`Environment`}>
                <SelectValue>
                  <span className="inline-flex items-center gap-1.5">
                    <span>{target?.label ?? gt`Choose an environment`}</span>
                    {target && isMarkedAlwaysOnServer(target) ? (
                      <Badge variant="info" size="sm">
                        <T>Server</T>
                      </Badge>
                    ) : null}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                {supported.map((env) => (
                  <SelectItem key={env.environmentId} value={env.environmentId}>
                    <span className="inline-flex items-center gap-1.5">
                      <span>{env.label}</span>
                      {isMarkedAlwaysOnServer(env) ? (
                        <Badge variant="info" size="sm">
                          <T>Server</T>
                        </Badge>
                      ) : null}
                    </span>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
        ) : null}
      </WorkspacePageHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <WorkspacePageContainer>
          {target ? (
            <PersonalList key={target.environmentId} environment={target} kind={kind} />
          ) : (
            <p className="text-sm text-muted-foreground">
              <T>Connect to a Nolu server to use chats and assistants.</T>
            </p>
          )}
        </WorkspacePageContainer>
      </div>
    </SidebarInset>
  );
}

function PersonalList({ environment, kind }: { environment: EnvironmentPresentation; kind: Kind }) {
  const gt = useGT();
  const assistant = kind === "dot";
  const { environmentId, serverConfig } = environment;
  const navigate = useNavigate();
  const { openScratchProject } = useScratchProject();
  const create = useOrchestrationCommand(threadEnvironment.createPersonal);
  const allowed = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const [query, setQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingSharedMemory, setEditingSharedMemory] = useState(false);
  const supportsSharedMemory = serverConfig?.environment.capabilities.sharedPersonalMemory === true;
  const isServerHost = isMarkedAlwaysOnServer(environment);
  const hasSharedMemory = (serverConfig?.settings.personalMemory.trim().length ?? 0) > 0;
  const all = useQuietThreadShells()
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
  const rows = all.filter((thread) =>
    thread.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const start = async (
    title: string,
    personal: PersonalThreadProfile,
    chatHistory?: ChatHistory,
  ) => {
    if (!serverConfig || !allowed || busy) return;
    setBusy(true);
    const project = await openScratchProject(environmentId);
    if (!project) {
      setBusy(false);
      return;
    }
    const settings = serverConfig.settings;
    const modelSelection = resolvePersonalModelSelection(
      readEnvironmentProviders(environmentId) ?? [],
      settings,
      project.id,
      resolveProjectSettings(settings, project.id, project).settings.defaultModelSelection,
    );
    if (!modelSelection) {
      setBusy(false);
      toastManager.add({
        type: "error",
        title: gt`Set up a provider first`,
        actionProps: {
          children: gt`Providers`,
          onClick: () => void navigate({ to: "/settings/providers" }),
        },
      });
      return;
    }
    const result = await create({
      environmentId,
      input: {
        threadId: newThreadId(),
        projectId: project.id,
        title,
        personal,
        ...(chatHistory ? { chatHistory } : {}),
        modelSelection,
      },
    });
    setBusy(false);
    if (result._tag === "Success") {
      setEditing(false);
      setImporting(false);
      await navigate({
        to: "/$environmentId/$threadId",
        params: { environmentId, threadId: result.value.threadId },
      });
    }
  };
  const Icon = assistant ? BotIcon : MessagesSquareIcon;
  // New assistants keep their own memory; chats stay opt-in.
  const initial = { kind, instructions: "", memory: "", allowMemoryUpdates: assistant };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
        <div className="max-w-md space-y-1.5">
          <h2 className="font-display font-extrabold text-2xl tracking-tight">
            {assistant ? gt`Personal assistants` : gt`Conversations`}
          </h2>
          <p className="text-sm text-muted-foreground">
            {assistant
              ? gt`Give each assistant a responsibility, then schedule check-ins or talk to it directly.`
              : gt`Ask a question, explore a file or work through an idea without opening a project.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {supportsSharedMemory ? (
            <Button
              variant="outline"
              disabled={busy || environment.connection.phase !== "connected"}
              onClick={() => setEditingSharedMemory(true)}
            >
              <BrainIcon />
              {hasSharedMemory ? gt`Shared memory` : gt`Add shared memory`}
            </Button>
          ) : null}
          {!assistant && (
            <Button
              variant="outline"
              disabled={!allowed || busy || environment.connection.phase !== "connected"}
              onClick={() => setImporting(true)}
            >
              <T>Import from ChatGPT</T>
            </Button>
          )}
          <Button
            disabled={!allowed || busy || environment.connection.phase !== "connected"}
            onClick={() => (assistant ? setEditing(true) : void start(gt`New chat`, initial))}
          >
            <PlusIcon />
            {assistant ? gt`New assistant` : gt`New chat`}
          </Button>
        </div>
      </div>
      {assistant && !isServerHost ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
          <span>
            <T>
              <Var>{environment.label}</Var> is not marked as an always-on Server. Mark a machine as
              a Server over Tailscale or NetBird so scheduled assistants and shared memory stay
              available across devices.
            </T>
          </span>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="xs"
              variant="outline"
              onClick={() => void navigate({ to: "/settings/access" })}
            >
              <T>Mark as Server</T>
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void navigate({ to: "/settings/connections" })}
            >
              <T>Environments</T>
            </Button>
          </div>
        </div>
      ) : null}
      {all.length > 0 && (
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={gt`Filter by name`}
          aria-label={gt`Filter by name`}
        />
      )}
      {rows.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-12 text-sm text-muted-foreground">
          <Icon className="size-7" />
          {all.length ? gt`No matches` : assistant ? gt`No assistants yet` : gt`No chats yet`}
        </div>
      )}
      <div className="flex flex-col gap-3">
        {rows.map((thread) => (
          <section key={thread.id} className="rounded-xl border bg-card">
            <div className="flex items-center gap-2 p-3">
              <button
                type="button"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-accent"
                onClick={() =>
                  void navigate({
                    to: "/$environmentId/$threadId",
                    params: { environmentId, threadId: thread.id },
                  })
                }
              >
                <Icon className="size-5 shrink-0 text-muted-foreground" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium" dir="auto">
                    {thread.title}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {thread.modelSelection.model} · {new Date(thread.updatedAt).toLocaleString()}
                  </span>
                </span>
                {thread.hasPendingApprovals || thread.hasPendingUserInput ? (
                  <Badge variant="warning">
                    <T>Needs you</T>
                  </Badge>
                ) : thread.source.status === "running" ? (
                  <Badge variant="info">
                    <T>Running</T>
                  </Badge>
                ) : null}
                <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </button>
              {assistant && <AssistantSchedule thread={thread} />}
            </div>
            {assistant && <AssistantActivity thread={thread} />}
          </section>
        ))}
      </div>
      {importing && (
        <ChatImportDialog
          busy={busy}
          onClose={() => setImporting(false)}
          onSelect={({ title, history }) => void start(title, initial, history)}
        />
      )}
      {editing && (
        <ProfileDialog
          initial={initial}
          busy={busy}
          onClose={() => setEditing(false)}
          onSave={start}
        />
      )}
      {editingSharedMemory && (
        <SharedMemoryDialog
          environment={environment}
          onClose={() => setEditingSharedMemory(false)}
        />
      )}
    </>
  );
}
