import type { PersonalPhonePage } from "@t3tools/client-runtime/personal-phone";
import { useAtomValueWhileVisible } from "../home/home-route-visibility";
import { LegendList } from "@legendapp/list/react-native";
import { useIsFocused, useNavigation, type StaticScreenProps } from "@react-navigation/native";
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
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { AuthOrchestrationOperateScope, ThreadId, type EnvironmentId } from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { T, useGT } from "gt-react-native";
import { use, useState, type ReactNode } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar, listSearchMode } from "../../components/ui/AppBar";
import type { AppBarAction, AppBarMenu } from "../../components/ui/AppBar.types";
import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import * as Dialog from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { RelativeTime } from "../../components/RelativeTime";
import { uuidv4 } from "../../lib/uuid";
import { NativeWorkspaceTabActivityContext } from "../../native/v5-workspace-context";
import { NativeScrollView } from "../../native/NativeScrollViewMarker";
import { useEnvironmentServerConfig } from "../../state/entities";
import { useEnvironments, type EnvironmentPresentation } from "../../state/environments";
import { projectEnvironment } from "../../state/projects";
import { useEnvironmentScope } from "../../state/session";
import { environmentThreadShells, threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useAdaptiveWorkspaceLayout } from "../layout/adaptive-workspace-context";
import { useSelectWorkspaceTab } from "../layout/workspace/useSelectWorkspaceTab";
import {
  PersonalPhoneHome,
  PersonalPhoneMore,
  PersonalSearch,
  PersonalPhoneTabs,
} from "./PersonalPhone";
import { useOpenPersonalThread, usePersonalPhone } from "./usePersonalNavigation";
import { TabletSidebar } from "./TabletSidebar";
import { useWorkspaceTabControls } from "../layout/workspace/WorkspaceTabsContext";
import { scheduledTaskDefaultModel } from "../settings/scheduledTaskDraft";
import { openSettings } from "../settings/settings-navigation";

export type PersonalThreadsRouteParams = {
  readonly kind: PersonalKind | "home";
  readonly environmentId?: EnvironmentId;
};

export function PersonalThreadsRouteScreen({
  route,
}: StaticScreenProps<PersonalThreadsRouteParams>) {
  return (
    <PersonalThreadsPage
      key={route.params.kind + (route.params.environmentId ?? "")}
      {...route.params}
    />
  );
}

export function PersonalTabletWorkspace({ children }: { readonly children: ReactNode }) {
  return <PersonalThreadsPage kind="chat">{children}</PersonalThreadsPage>;
}

function PersonalThreadsPage({
  kind,
  environmentId,
  children,
}: PersonalThreadsRouteParams & { readonly children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const workspace = useWorkspaceTabControls();
  const gt = useGT();
  const navigation = useNavigation();
  const { environments } = useEnvironments();
  const [code, setCode] = useState(false);
  const [picked, setPicked] = useState<EnvironmentId | null>(environmentId ?? null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<PersonalPhonePage>(kind);
  const phone = usePersonalPhone();
  const supported = environments.filter(isSupportedPersonalEnvironment);
  const target =
    resolvePersonalEnvironment(environments, null, picked) ??
    (children ? resolvePersonalEnvironment(environments, null, null) : undefined);
  const assistant = kind === "dot";
  const title = assistant ? gt`Assistants` : gt`Chats`;

  if (children && !target) return children;
  if (children && code)
    return (
      <View className="flex-1 bg-drawer">
        <View className="flex-1">{children}</View>
        <View
          className="px-5"
          style={{ paddingBottom: Math.max(workspace?.bottomClearance ?? 0, insets.bottom + 12) }}
        >
          <Button label={gt`Chats`} onPress={() => setCode(false)} />
        </View>
      </View>
    );
  if (!target) {
    return (
      <View className="flex-1 bg-screen">
        <AppBar title={title} onBack={() => navigation.goBack()} />
        <View className="flex-1 justify-center px-6">
          <EmptyState
            title={title}
            detail={gt`Connect to a Nolu server to use chats and assistants.`}
            action={
              <Button
                label={gt`Environments`}
                onPress={() => openSettings(navigation, "SettingsEnvironments")}
              />
            }
          />
        </View>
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
        Keyboard.dismiss();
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
  readonly environment: EnvironmentPresentation;
  readonly supported: ReadonlyArray<EnvironmentPresentation>;
  readonly kind: PersonalKind;
  readonly onCode?: () => void;
  readonly phonePage: PersonalPhonePage | null;
  readonly onSelectPage: (page: PersonalPhonePage) => void;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly onPickEnvironment: (environmentId: EnvironmentId) => void;
}) {
  const gt = useGT();
  const navigation = useNavigation();
  const openThread = useOpenPersonalThread(props.environment.environmentId);
  const selectTab = useSelectWorkspaceTab();
  const insets = useSafeAreaInsets();
  const { environment, kind, phonePage, onSelectPage } = props;
  const tablet = useAdaptiveWorkspaceLayout().layout.usesSplitView;
  const bottomSearch = phonePage !== null || tablet;
  const home = phonePage === "home";
  const more = phonePage === "more";
  const onHistory = () => onSelectPage("chat");
  const { environmentId } = environment;
  const serverConfig = useEnvironmentServerConfig(environmentId);
  const assistant = kind === "dot";
  const title = assistant ? gt`Assistants` : gt`Chats`;
  const [creating, setCreating] = useState(false);

  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const openScratch = useAtomCommand(projectEnvironment.openScratch, { reportFailure: false });
  const createPersonal = useAtomCommand(threadEnvironment.createPersonal, { reportFailure: false });
  const focused = useIsFocused();
  const tabActive = use(NativeWorkspaceTabActivityContext)?.active ?? true;
  const allShells = useAtomValueWhileVisible(
    environmentThreadShells.quietThreadShellsAtom,
    props.onCode ? tabActive : !phonePage || (focused && !home && !more),
  );
  const all = home || more ? [] : personalThreadsFor(allShells, environmentId, kind);
  const rows = filterPersonalThreadsByName(all, props.query);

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
    const scratch = await openScratch({ environmentId, input: {} });
    if (scratch._tag !== "Success") {
      setCreating(false);
      if (!isAtomCommandInterrupted(scratch)) {
        Dialog.alert(gt`Could not create chat`, String(squashAtomCommandFailure(scratch)));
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
      Dialog.alert(
        gt`Set up a provider first`,
        gt`Enable a provider in Settings before starting a chat.`,
      );
      return;
    }
    const result = await createPersonal({
      environmentId,
      input: {
        threadId: ThreadId.make(uuidv4()),
        projectId: project.id,
        title: gt`New chat`,
        personal: initialPersonalProfile("chat"),
        modelSelection,
      },
    });
    setCreating(false);
    if (result._tag === "Success") {
      openThread(result.value.threadId);
    } else if (!isAtomCommandInterrupted(result)) {
      Dialog.alert(gt`Could not create chat`, String(squashAtomCommandFailure(result)));
    }
  };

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

  const actions: AppBarAction[] = home
    ? [{ accessibilityLabel: gt`Chats`, icon: "line.3.horizontal", onPress: onHistory }]
    : more
      ? [
          {
            accessibilityLabel: gt`Settings`,
            icon: "gearshape",
            onPress: () => selectTab("settings"),
          },
        ]
      : [
          {
            accessibilityLabel: assistant ? gt`New assistant` : gt`New chat`,
            icon: "plus",
            disabled: !canOperate || creating,
            onPress: () => void handleCreate(),
          },
        ];

  const menus: AppBarMenu[] =
    props.supported.length > 1
      ? [
          {
            title: gt({ context: "filter menu heading" })`Environment`,
            icon: "server.rack",
            items: props.supported.map((entry) => ({
              id: entry.environmentId,
              title: isMarkedAlwaysOnServer(entry) ? `${entry.label} · ${gt`Server`}` : entry.label,
              selected: entry.environmentId === environmentId,
              onPress: () => props.onPickEnvironment(entry.environmentId),
            })),
          },
        ]
      : [];

  const content = home ? (
    <PersonalPhoneHome
      canCreate={canOperate}
      creating={creating}
      onCreate={() => void handleCreate()}
      onHistory={onHistory}
    />
  ) : more ? (
    <PersonalPhoneMore query={props.query} onHistory={onHistory} />
  ) : (
    <LegendList
      {...(bottomSearch ? { keyboardShouldPersistTaps: "handled" as const } : {})}
      data={[...rows]}
      keyExtractor={(item) => `${item.environmentId}:${item.id}`}
      renderScrollComponent={NativeScrollView}
      estimatedItemSize={phonePage ? 56 : 76}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: bottomSearch ? 12 : Math.max(insets.bottom, 18) + 18,
        gap: phonePage ? 2 : 10,
      }}
      ListEmptyComponent={
        <View className="pt-12">
          <EmptyState
            title={
              props.query.trim()
                ? gt`No matches`
                : assistant
                  ? gt`No assistants yet`
                  : gt`No chats yet`
            }
            detail={
              props.query.trim()
                ? gt`Try a different search.`
                : assistant
                  ? gt`Give each assistant a responsibility, then schedule check-ins or talk to it directly.`
                  : gt`Ask a question, explore a file or work through an idea without opening a project.`
            }
            action={
              !props.query.trim() && canOperate ? (
                <Button
                  tone="primary"
                  label={assistant ? gt`New assistant` : gt`New chat`}
                  onPress={() => void handleCreate()}
                />
              ) : undefined
            }
          />
        </View>
      }
      renderItem={({ item }) => (
        <View
          className={
            phonePage
              ? "min-h-[52px] flex-row items-center"
              : "flex-row items-center rounded-2xl border border-border-subtle bg-surface"
          }
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={() => openThread(item.id)}
            className="min-w-0 flex-1 flex-row items-center gap-3 px-4 py-3.5 active:opacity-70"
          >
            {phonePage && !assistant ? null : (
              <View className="size-9 items-center justify-center rounded-xl bg-subtle">
                <SymbolView
                  name={assistant ? "person.crop.circle" : "bubble.left.and.bubble.right"}
                  size={18}
                  tintColorClassName="accent-foreground-muted"
                />
              </View>
            )}
            <View className="min-w-0 flex-1 gap-0.5">
              <Text numberOfLines={1} className="font-t3-medium text-base text-foreground">
                {item.title}
              </Text>
              {phonePage ? null : (
                <View className="flex-row items-center gap-1.5">
                  <Text numberOfLines={1} className="shrink text-xs text-foreground-muted">
                    {item.modelSelection.model}
                  </Text>
                  <Text className="text-xs text-foreground-muted">·</Text>
                  <Text className="text-xs text-foreground-muted">
                    <RelativeTime timestamp={item.updatedAt} />
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
          <View className="flex-row items-center gap-1 pr-2">
            {assistant ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={gt`Schedule`}
                onPress={() =>
                  navigation.navigate("AssistantSchedule", {
                    environmentId,
                    threadId: item.id,
                  })
                }
                className={
                  phonePage
                    ? "size-[44px] items-center justify-center rounded-full active:opacity-70"
                    : "size-9 items-center justify-center rounded-full active:opacity-70"
                }
              >
                <SymbolView
                  name="calendar.badge.clock"
                  size={18}
                  tintColorClassName="accent-foreground-muted"
                />
              </Pressable>
            ) : null}
            {canOperate ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={assistant ? gt`Assistant profile` : gt`Chat preferences`}
                onPress={() =>
                  navigation.navigate("PersonalProfile", {
                    mode: "edit",
                    kind,
                    environmentId,
                    threadId: item.id,
                  })
                }
                className={
                  phonePage
                    ? "size-[44px] items-center justify-center rounded-full active:opacity-70"
                    : "size-9 items-center justify-center rounded-full active:opacity-70"
                }
              >
                <SymbolView
                  name="slider.horizontal.3"
                  size={18}
                  tintColorClassName="accent-foreground-muted"
                />
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
    />
  );

  return (
    <View className="flex-1 bg-screen">
      <AppBar
        title={home ? "Nolu AI" : more ? gt`More` : title}
        subtitle={
          isMarkedAlwaysOnServer(environment)
            ? `${environment.label} · ${gt`Server`}`
            : environment.label
        }
        onBack={() => navigation.goBack()}
        actions={actions}
        menus={menus}
        {...(bottomSearch
          ? {}
          : {
              search: {
                value: props.query,
                onChangeText: props.onQueryChange,
                placeholder: gt`Filter by name`,
                compactPlaceholder: gt({ context: "search field placeholder" })`Search`,
                mode: listSearchMode,
              },
            })}
      />
      {bottomSearch && !home ? (
        <PersonalSearch
          key={phonePage ?? kind}
          {...(tablet
            ? { placeholder: gt`Filter by name`, bottomInset: Math.max(insets.bottom, 16) }
            : {})}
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
  readonly phoneOnly?: boolean;
  readonly onOpenHome: () => void;
  readonly onOpenChats: () => void;
  readonly onOpenAssistants: () => void;
}) {
  const gt = useGT();
  const phone = usePersonalPhone();
  if (phone) {
    const links = [
      { label: gt`Home`, icon: "house", onPress: props.onOpenHome },
      { label: gt`Chats`, icon: "bubble.left.and.bubble.right", onPress: props.onOpenChats },
      { label: gt`Assistants`, icon: "person.crop.circle", onPress: props.onOpenAssistants },
    ] as const;
    return (
      <View
        className={props.phoneOnly ? "mt-4 w-full flex-row gap-2" : "flex-row gap-2 px-4 pb-2 pt-1"}
      >
        {links.map(({ label, icon, onPress }) => (
          <Pressable
            key={icon}
            accessibilityRole="button"
            onPress={onPress}
            className="min-h-[46px] flex-1 items-center justify-center gap-0.5 rounded-full bg-subtle px-1 py-1 active:opacity-70"
          >
            <SymbolView name={icon} size={18} tintColorClassName="accent-foreground" />
            <Text className="text-center font-t3-medium text-xs text-foreground">{label}</Text>
          </Pressable>
        ))}
      </View>
    );
  }
  if (props.phoneOnly) return null;
  return (
    <View className="flex-row gap-2 px-4 pb-2 pt-1">
      <Pressable
        accessibilityRole="button"
        onPress={props.onOpenChats}
        className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 active:opacity-70"
      >
        <SymbolView
          name="bubble.left.and.bubble.right"
          size={16}
          tintColorClassName="accent-foreground-muted"
        />
        <Text className="font-t3-medium text-sm text-foreground">
          <T>Chats</T>
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={props.onOpenAssistants}
        className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 active:opacity-70"
      >
        <SymbolView
          name="person.crop.circle"
          size={16}
          tintColorClassName="accent-foreground-muted"
        />
        <Text className="font-t3-medium text-sm text-foreground">
          <T>Assistants</T>
        </Text>
      </Pressable>
    </View>
  );
}
