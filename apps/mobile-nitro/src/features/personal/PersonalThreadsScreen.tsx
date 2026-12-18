import type { PersonalPhonePage } from "@t3tools/client-runtime/personal-phone";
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
import { Platform } from "nitro-ui-core";
import { Fragment, useState, type ReactNode } from "react";
import { useNavigation, useRoute } from "nitro-ui-navigation";
import type { StackNavigationProp } from "nitro-ui-navigation";
import { Text, View } from "nitro-ui-renderer";

import { TabletSidebar } from "./TabletSidebar.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { useAtomValueWhileVisible } from "../../lib/useAtomValueWhileVisible.ts";
import { useIsFocused } from "../../lib/screenState.ts";
import { useMessages } from "../../i18n/messages.ts";
import { openAppLink } from "../../navigation/rootNavigation.ts";
import { selectSplitDetail, useSplitRole, useIsSplitExpanded } from "../../navigation/splitView.ts";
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
import { useIOSChromePosture } from "../../ui/chromePosture.ts";
import {
  PersonalPhoneHome,
  PersonalPhoneMore,
  PersonalSearch,
  PersonalPhoneTabs,
} from "./PersonalPhone.tsx";
import { useTheme } from "../../ui/theme.ts";
import { showAlert } from "../../ui/uikit.ts";
import { Note, SettingsPage, TextBlock } from "../settings/controls.tsx";
import { scheduledTaskDefaultModel } from "../settings/scheduledTaskDraft.ts";

type Navigation = StackNavigationProp<DetailRoutes>;

export interface NitroPersonalEnvironment {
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

function usePersonalPhone() {
  const posture = useIOSChromePosture();
  return !useIsSplitExpanded() && posture === "phone";
}

export function PersonalThreadsScreen() {
  const params = useRoute().params as DetailRoutes["PersonalThreads"];
  return <PersonalThreadsPage key={params.kind + (params.environmentId ?? "")} {...params} />;
}

export function PersonalTabletWorkspace({ children }: { readonly children: ReactNode }) {
  return <PersonalThreadsPage kind="chat">{children}</PersonalThreadsPage>;
}

function PersonalThreadsPage({
  kind,
  environmentId,
  children,
}: DetailRoutes["PersonalThreads"] & { readonly children?: ReactNode }) {
  const m = useMessages();
  const theme = useTheme();
  const insets = useSafeArea("bottom");
  const presentations = useAtomValue(environmentPresentations.presentationsAtom);
  const [code, setCode] = useState(false);
  const [picked, setPicked] = useState<EnvironmentId | null>(environmentId ?? null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<PersonalPhonePage>(kind);
  const phone = usePersonalPhone();
  const environments: NitroPersonalEnvironment[] = [...presentations.entries()].map(
    ([environmentId, presentation]) => ({
      environmentId,
      label: presentation.entry.target.label,
      connection: presentation.connection,
      serverConfig: presentation.serverConfig,
    }),
  );
  const supported = environments.filter(isSupportedPersonalEnvironment);
  const target =
    resolvePersonalEnvironment(environments, null, picked) ??
    (children ? resolvePersonalEnvironment(environments, null, null) : undefined);
  const assistant = kind === "dot";
  const title = assistant ? m(msg("Assistants")) : m(msg("Chats"));

  if (children && !target) return children;
  if (children && code)
    return (
      <View layout={{ flex: 1 }} style={{ background: theme.drawer }}>
        <View layout={{ flex: 1 }}>{children}</View>
        <View
          layout={{
            paddingLeft: 20,
            paddingRight: 20,
            paddingBottom: insets.bottom + (Platform.OS === "android" ? 88 : 12),
          }}
        >
          <Button
            label={m(msg("Chats"))}
            icon="arrow.left"
            fullWidth
            onPress={() => setCode(false)}
          />
        </View>
      </View>
    );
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
      kind={(phone ? page : kind) === "dot" ? "dot" : "chat"}
      {...(children
        ? {
            onCode: () => {
              setQuery("");
              setCode(true);
            },
          }
        : {})}
      phonePage={phone && !children ? page : null}
      onSelectPage={(next) => {
        if (next !== page) {
          setQuery("");
          setPage(next);
        }
      }}
      query={query}
      onQueryChange={setQuery}
      onPickEnvironment={(id) => {
        setQuery("");
        setPicked(id);
      }}
    />
  );
}

function PersonalThreadsList(props: {
  readonly environment: NitroPersonalEnvironment;
  readonly supported: ReadonlyArray<NitroPersonalEnvironment>;
  readonly kind: PersonalKind;
  readonly onCode?: () => void;
  readonly phonePage: PersonalPhonePage | null;
  readonly onSelectPage: (page: PersonalPhonePage) => void;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly onPickEnvironment: (environmentId: EnvironmentId) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const splitRole = useSplitRole();
  const tablet = useIsSplitExpanded();
  const { environment, kind, phonePage, onSelectPage } = props;
  const Rows = phonePage ? Fragment : GroupedSection;
  const home = phonePage === "home";
  const more = phonePage === "more";
  const onHistory = () => onSelectPage("chat");
  const { environmentId } = environment;
  const assistant = kind === "dot";
  const title = assistant ? m(msg("Assistants")) : m(msg("Chats"));
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const focused = useIsFocused();
  const allShells = useAtomValueWhileVisible(
    environmentThreadShells.quietThreadShellsAtom,
    !phonePage || (focused && !home && !more),
  );
  const all = home || more ? [] : personalThreadsFor(allShells, environmentId, kind);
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

  if (props.onCode) {
    return (
      <TabletSidebar
        environment={environment}
        supported={props.supported}
        onPickEnvironment={props.onPickEnvironment}
        rows={rows}
        query={props.query}
        onQueryChange={props.onQueryChange}
        onThread={openThread}
        onCode={props.onCode}
        onCreate={() => void handleCreate()}
        canCreate={canOperate && !creating}
      />
    );
  }

  const content = home ? (
    <PersonalPhoneHome
      canCreate={canOperate}
      creating={creating}
      onCreate={() => void handleCreate()}
      onHistory={onHistory}
    />
  ) : more ? (
    <PersonalPhoneMore
      query={props.query}
      onQueryChange={props.onQueryChange}
      onHistory={onHistory}
    />
  ) : (
    <>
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
        <Rows>
          {rows.map((item) => (
            <View
              key={`${item.environmentId}:${item.id}`}
              layout={{
                flexDirection: "row",
                alignItems: "center",
                paddingLeft: phonePage ? 6 : 16,
                paddingRight: phonePage ? 0 : 10,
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
                {phonePage && !assistant ? null : (
                  <Icon
                    name={assistant ? "person.crop.circle" : "bubble.left.and.bubble.right"}
                    size={20}
                    color={theme.icon}
                  />
                )}
                <View layout={{ flex: 1, gap: 2 }}>
                  <Text fontSize={16} fontWeight="medium" color={theme.foreground}>
                    {item.title}
                  </Text>
                  {phonePage ? null : (
                    <Text fontSize={13} color={theme.muted}>
                      {item.modelSelection.model}
                    </Text>
                  )}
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
                  layout={{ padding: phonePage ? 13 : 8 }}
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
                  layout={{ padding: phonePage ? 13 : 8 }}
                >
                  <Icon name="slider.horizontal.3" size={18} color={theme.icon} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </Rows>
      )}
      {!canOperate ? <Note>{m(msg("Read-only access on this environment."))}</Note> : null}
    </>
  );

  return (
    <View layout={{ flex: 1 }}>
      <NavigationBar
        title={{ text: home ? "Nolu AI" : more ? m(msg("More")) : title, subtitle }}
        {...(phonePage || tablet
          ? {}
          : {
              search: {
                placeholder: m(msg("Filter by name")),
                onChange: props.onQueryChange,
              },
            })}
        actions={{
          items: home
            ? [{ id: "history", title: m(msg("Chats")), systemImage: "line.3.horizontal" }]
            : more
              ? [{ id: "settings", title: m(msg("Settings")), systemImage: "gearshape" }]
              : canOperate
                ? [
                    {
                      id: "create-personal",
                      title: assistant ? m(msg("New assistant")) : m(msg("New chat")),
                      systemImage: "plus",
                    },
                  ]
                : [],
          onSelect: (id) => {
            if (id === "history") onHistory();
            if (id === "settings") openAppLink({ kind: "settings", screen: { name: "Settings" } });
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
      {!phonePage && !tablet ? (
        <SettingsPage lazy>{content}</SettingsPage>
      ) : !home && !more ? (
        <PersonalSearch
          key={phonePage ?? kind}
          {...(tablet ? { placeholder: m(msg("Filter by name")), gap: 18 } : {})}
          query={props.query}
          onQueryChange={props.onQueryChange}
        >
          {content}
        </PersonalSearch>
      ) : (
        content
      )}
      {phonePage ? <PersonalPhoneTabs page={phonePage} onSelect={onSelectPage} /> : null}
    </View>
  );
}

export function PersonalHomeQuickLinks(props: {
  readonly onOpenHome: () => void;
  readonly onOpenChats: () => void;
  readonly onOpenAssistants: () => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const phone = usePersonalPhone();
  const links = [
    ...(phone ? [{ label: m(msg("Home")), icon: "house", onPress: props.onOpenHome }] : []),
    { label: m(msg("Chats")), icon: "bubble.left.and.bubble.right", onPress: props.onOpenChats },
    { label: m(msg("Assistants")), icon: "person.crop.circle", onPress: props.onOpenAssistants },
  ];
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
      {links.map(({ label, icon, onPress }) => (
        <Pressable
          key={icon}
          onPress={onPress}
          layout={{
            flex: 1,
            flexDirection: phone ? "column" : "row",
            alignItems: "center",
            justifyContent: "center",
            gap: phone ? 2 : 6,
            minHeight: phone ? 46 : 38,
            paddingLeft: phone ? 2 : 12,
            paddingRight: phone ? 2 : 12,
          }}
          style={{
            background: phone ? theme.subtle : theme.groupedCard,
            cornerRadius: phone ? 23 : 12,
          }}
        >
          <Icon name={icon} size={phone ? 18 : 16} color={theme.icon} />
          <Text fontSize={phone ? 12 : 14} fontWeight="medium" color={theme.foreground}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
