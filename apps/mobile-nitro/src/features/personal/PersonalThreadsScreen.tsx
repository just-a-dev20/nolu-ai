import { useAtomValue } from "@effect/atom-react";
import {
  filterPersonalThreadsByName,
  initialPersonalProfile,
  isMarkedAlwaysOnServer,
  isSupportedPersonalEnvironment,
  personalThreadsFor,
  resolvePersonalEnvironment,
  resolvePersonalModelSelection,
  type PersonalKind,
} from "@t3tools/client-runtime/personal-threads";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { AuthOrchestrationOperateScope, ThreadId, type EnvironmentId } from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { msg } from "gt-i18n";
import { useState } from "react";
import { useNavigation, useRoute } from "nitro-ui-navigation";
import type { StackNavigationProp } from "nitro-ui-navigation";
import { Text, View } from "nitro-ui-renderer";

import { useMessages } from "../../i18n/messages.ts";
import { openAppLink } from "../../navigation/rootNavigation.ts";
import { selectSplitDetail, useSplitRole } from "../../navigation/splitView.ts";
import { randomUUID } from "../../platform/native.ts";
import type { DetailRoutes } from "../../routes.ts";
import { environmentPresentations } from "../../state/environments.ts";
import { projectEnvironment } from "../../state/projects.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { serverEnvironment, useEnvironmentScope } from "../../state/server.ts";
import { environmentThreadShells, threadEnvironment } from "../../state/threads.ts";
import { Button } from "../../ui/Button.tsx";
import { GroupedSection } from "../../ui/Grouped.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { NavigationBar } from "../../ui/NavigationBar.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useTheme } from "../../ui/theme.ts";
import { showAlert } from "../../ui/uikit.ts";
import { Note, SettingsPage, TextBlock } from "../settings/controls.tsx";
import { scheduledTaskDefaultModel } from "../settings/scheduledTaskDraft.ts";

type Navigation = StackNavigationProp<DetailRoutes>;

interface NitroPersonalEnvironment {
  readonly environmentId: EnvironmentId;
  readonly label: string;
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

export function PersonalThreadsScreen() {
  const m = useMessages();
  const { kind } = useRoute().params as DetailRoutes["PersonalThreads"];
  const presentations = useAtomValue(environmentPresentations.presentationsAtom);
  const [picked, setPicked] = useState<EnvironmentId | null>(null);
  const [query, setQuery] = useState("");
  const environments: NitroPersonalEnvironment[] = [...presentations.entries()].map(
    ([environmentId, presentation]) => ({
      environmentId,
      label: presentation.entry.target.label,
      connection: presentation.connection,
      serverConfig: presentation.serverConfig,
    }),
  );
  const supported = environments.filter(isSupportedPersonalEnvironment);
  const target = resolvePersonalEnvironment(environments, null, picked);
  const assistant = kind === "dot";
  const title = assistant ? m(msg("Assistants")) : m(msg("Chats"));

  if (!target) {
    return (
      <View layout={{ flex: 1 }}>
        <NavigationBar title={{ text: title }} />
        <SettingsPage>
          <GroupedSection>
            <TextBlock
              title={title}
              lines={[m(msg("Connect to a Nolu server to use chats and assistants."))]}
            />
          </GroupedSection>
          <Button
            label={m(msg("Environments"))}
            onPress={() => openAppLink({ kind: "settings", screen: { name: "Environments" } })}
          />
        </SettingsPage>
      </View>
    );
  }

  return (
    <PersonalThreadsList
      key={target.environmentId}
      environment={target}
      supported={supported}
      kind={kind}
      query={query}
      onQueryChange={setQuery}
      onPickEnvironment={setPicked}
    />
  );
}

function PersonalThreadsList(props: {
  readonly environment: NitroPersonalEnvironment;
  readonly supported: ReadonlyArray<NitroPersonalEnvironment>;
  readonly kind: PersonalKind;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly onPickEnvironment: (environmentId: EnvironmentId) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const splitRole = useSplitRole();
  const { environment, kind } = props;
  const { environmentId } = environment;
  const assistant = kind === "dot";
  const title = assistant ? m(msg("Assistants")) : m(msg("Chats"));
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const allShells = useAtomValue(environmentThreadShells.quietThreadShellsAtom);
  const all = personalThreadsFor(allShells, environmentId, kind);
  const rows = filterPersonalThreadsByName(all, props.query);
  const [creating, setCreating] = useState(false);

  const openThread = (thread: EnvironmentThreadShell) => {
    selectSplitDetail<DetailRoutes, "Thread">(navigation, splitRole, "Thread", {
      environmentId: thread.environmentId,
      threadId: thread.id,
      title: thread.title,
      subtitle: environment.label,
    });
  };

  const handleCreate = async () => {
    if (!canOperate || creating) return;
    if (assistant) {
      navigation.navigate("PersonalProfile", {
        mode: "create",
        kind: "dot",
        environmentId,
      });
      return;
    }
    if (!serverConfig) return;
    setCreating(true);
    const scratch = await runAtomCommand(
      appAtomRegistry,
      projectEnvironment.openScratch,
      { environmentId, input: {} },
      { label: projectEnvironment.openScratch.label, reportFailure: false },
    );
    if (scratch._tag !== "Success") {
      setCreating(false);
      if (!isAtomCommandInterrupted(scratch)) {
        void showAlert(m(msg("Could not create chat")), String(squashAtomCommandFailure(scratch)));
      }
      return;
    }
    const project = scratch.value;
    const settings = serverConfig.settings;
    const modelSelection = resolvePersonalModelSelection({
      settings,
      projectId: project.id,
      configured: resolveProjectSettings(settings, project.id, project).settings
        .defaultModelSelection,
      available: () => scheduledTaskDefaultModel(serverConfig, project),
    });
    if (!modelSelection) {
      setCreating(false);
      void showAlert(
        m(msg("Set up a provider first")),
        m(msg("Enable a provider in Settings before starting a chat.")),
      );
      return;
    }
    const result = await runAtomCommand(
      appAtomRegistry,
      threadEnvironment.createPersonal,
      {
        environmentId,
        input: {
          threadId: ThreadId.make(randomUUID()),
          projectId: project.id,
          title: m(msg("New chat")),
          personal: initialPersonalProfile("chat"),
          modelSelection,
        },
      },
      { label: threadEnvironment.createPersonal.label, reportFailure: false },
    );
    setCreating(false);
    if (result._tag === "Success") {
      selectSplitDetail<DetailRoutes, "Thread">(navigation, splitRole, "Thread", {
        environmentId,
        threadId: result.value.threadId,
        title: m(msg("New chat")),
        subtitle: environment.label,
      });
    } else if (!isAtomCommandInterrupted(result)) {
      void showAlert(m(msg("Could not create chat")), String(squashAtomCommandFailure(result)));
    }
  };

  const subtitle = isMarkedAlwaysOnServer(environment)
    ? `${environment.label} · ${m(msg("Server"))}`
    : environment.label;

  return (
    <View layout={{ flex: 1 }}>
      <NavigationBar
        title={{ text: title, subtitle }}
        search={{
          placeholder: m(msg("Filter by name")),
          onChange: props.onQueryChange,
        }}
        actions={{
          items: canOperate
            ? [
                {
                  id: "create-personal",
                  title: assistant ? m(msg("New assistant")) : m(msg("New chat")),
                  systemImage: "plus",
                },
              ]
            : [],
          onSelect: (id) => {
            if (id === "create-personal") void handleCreate();
          },
        }}
        {...(props.supported.length > 1
          ? {
              menu: {
                title: m(msg({ context: "filter menu heading" })`Environment`),
                items: props.supported.map((entry) => ({
                  id: entry.environmentId,
                  title: isMarkedAlwaysOnServer(entry)
                    ? `${entry.label} · ${m(msg("Server"))}`
                    : entry.label,
                  icon: "server.rack",
                  selected: entry.environmentId === environmentId,
                  onPress: () => props.onPickEnvironment(entry.environmentId),
                })),
              },
            }
          : {})}
      />
      <SettingsPage lazy>
        {rows.length === 0 ? (
          <>
            <GroupedSection>
              <TextBlock
                title={
                  props.query.trim()
                    ? m(msg("No matches"))
                    : assistant
                      ? m(msg("No assistants yet"))
                      : m(msg("No chats yet"))
                }
                lines={[
                  props.query.trim()
                    ? m(msg("Try a different search."))
                    : assistant
                      ? m(
                          msg(
                            "Give each assistant a responsibility, then schedule check-ins or talk to it directly.",
                          ),
                        )
                      : m(
                          msg(
                            "Ask a question, explore a file or work through an idea without opening a project.",
                          ),
                        ),
                ]}
              />
            </GroupedSection>
            {!props.query.trim() && canOperate ? (
              <Button
                tone="primary"
                fullWidth
                disabled={creating}
                label={assistant ? m(msg("New assistant")) : m(msg("New chat"))}
                onPress={() => void handleCreate()}
              />
            ) : null}
          </>
        ) : (
          <GroupedSection>
            {rows.map((item) => (
              <View
                key={`${item.environmentId}:${item.id}`}
                layout={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingLeft: 16,
                  paddingRight: 10,
                  minHeight: 56,
                }}
              >
                <Pressable
                  onPress={() => openThread(item)}
                  layout={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingTop: 10,
                    paddingBottom: 10,
                  }}
                >
                  <Icon
                    name={assistant ? "person.crop.circle" : "bubble.left.and.bubble.right"}
                    size={20}
                    color={theme.icon}
                  />
                  <View layout={{ flex: 1, gap: 2 }}>
                    <Text fontSize={16} fontWeight="medium" color={theme.foreground}>
                      {item.title}
                    </Text>
                    <Text fontSize={13} color={theme.muted}>
                      {item.modelSelection.model}
                    </Text>
                  </View>
                </Pressable>
                {assistant ? (
                  <Pressable
                    onPress={() =>
                      navigation.navigate("AssistantSchedule", {
                        environmentId,
                        threadId: item.id,
                      })
                    }
                    layout={{ paddingLeft: 8, paddingRight: 8, paddingTop: 8, paddingBottom: 8 }}
                  >
                    <Icon name="calendar.badge.clock" size={18} color={theme.icon} />
                  </Pressable>
                ) : null}
                {canOperate ? (
                  <Pressable
                    onPress={() =>
                      navigation.navigate("PersonalProfile", {
                        mode: "edit",
                        kind,
                        environmentId,
                        threadId: item.id,
                      })
                    }
                    layout={{ paddingLeft: 8, paddingRight: 8, paddingTop: 8, paddingBottom: 8 }}
                  >
                    <Icon name="slider.horizontal.3" size={18} color={theme.icon} />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </GroupedSection>
        )}
        {!canOperate ? <Note>{m(msg("Read-only access on this environment."))}</Note> : null}
      </SettingsPage>
    </View>
  );
}

export function PersonalHomeQuickLinks(props: {
  readonly onOpenChats: () => void;
  readonly onOpenAssistants: () => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  return (
    <View
      layout={{
        flexDirection: "row",
        gap: 8,
        paddingLeft: 16,
        paddingRight: 16,
        paddingTop: 6,
        paddingBottom: 6,
      }}
    >
      <Pressable
        onPress={props.onOpenChats}
        layout={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          minHeight: 38,
          paddingLeft: 12,
          paddingRight: 12,
        }}
        style={{ background: theme.groupedCard, cornerRadius: 12 }}
      >
        <Icon name="bubble.left.and.bubble.right" size={16} color={theme.icon} />
        <Text fontSize={14} fontWeight="medium" color={theme.foreground}>
          {m(msg("Chats"))}
        </Text>
      </Pressable>
      <Pressable
        onPress={props.onOpenAssistants}
        layout={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          minHeight: 38,
          paddingLeft: 12,
          paddingRight: 12,
        }}
        style={{ background: theme.groupedCard, cornerRadius: 12 }}
      >
        <Icon name="person.crop.circle" size={16} color={theme.icon} />
        <Text fontSize={14} fontWeight="medium" color={theme.foreground}>
          {m(msg("Assistants"))}
        </Text>
      </Pressable>
    </View>
  );
}
