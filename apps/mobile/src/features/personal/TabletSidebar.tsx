import { LegendList } from "@legendapp/list/react-native";
import { useNavigationState } from "@react-navigation/native";
import {
  personalTabletLinks,
  personalTabletRecentCount,
  type PersonalTabletPage,
} from "@t3tools/client-runtime/personal-phone";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useGT, useMessages } from "gt-react-native";
import { use, useRef, useState } from "react";
import { Platform, Pressable, TextInput, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText } from "../../components/ui/AppText";
import { Menu } from "../../components/ui/Menu";
import { NativeScrollView } from "../../native/NativeScrollViewMarker";
import { NativeWorkspaceTabActivityContext } from "../../native/v5-workspace-context";
import { useSuppressAndroidHomeFab } from "../home/FabScrollContext";
import { NativeStackScreenOptions } from "../../native/StackHeader";
import type { EnvironmentPresentation } from "../../state/environments";
import { useHardwareKeyboardCommand } from "../keyboard/hardwareKeyboardCommands";
import { useSelectWorkspaceDetail } from "../layout/workspace/useSelectWorkspaceDetail";
import { useSelectWorkspaceTab } from "../layout/workspace/useSelectWorkspaceTab";
import { useWorkspaceTabControls } from "../layout/workspace/WorkspaceTabsContext";

const routes = {
  Projects: "SettingsProjectOverview",
  ScheduledTasks: "SettingsScheduledTasks",
  Providers: "SettingsProviderAccounts",
  Appearance: "SettingsAppearance",
} as const;

export function TabletSidebar(props: {
  readonly environment: EnvironmentPresentation;
  readonly supported: readonly EnvironmentPresentation[];
  readonly onPickEnvironment: (id: EnvironmentPresentation["environmentId"]) => void;
  readonly rows: readonly EnvironmentThreadShell[];
  readonly onThread: (id: EnvironmentThreadShell["id"]) => void;
  readonly onCode: () => void;
  readonly onCreate: () => void;
  readonly canCreate: boolean;
  readonly query: string;
  readonly onQueryChange: (text: string) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const select = useSelectWorkspaceDetail();
  const selectTab = useSelectWorkspaceTab();
  const insets = useSafeAreaInsets();
  const tabActive = use(NativeWorkspaceTabActivityContext)?.active ?? true;
  useSuppressAndroidHomeFab(tabActive);
  const clearance = useWorkspaceTabControls()?.bottomClearance ?? 0;
  const [search, setSearch] = useState(false);
  const input = useRef<TextInputInstance>(null);
  const selected = useNavigationState((state) =>
    state.routes.find((route) => route.name !== "Home"),
  );
  const { environmentId } = props.environment;
  const activeThread =
    selected?.name === "Thread" &&
    selected.params &&
    "environmentId" in selected.params &&
    selected.params.environmentId === environmentId &&
    "threadId" in selected.params
      ? selected.params.threadId
      : null;
  const open = (page: PersonalTabletPage) => {
    if (page === "Code") return props.onCode();
    if (page === "Assistants" || page === "Chats") {
      select({
        name: "PersonalThreads",
        params: { kind: page === "Assistants" ? "dot" : "chat", environmentId },
      });
    } else select({ name: routes[page], params: undefined });
  };
  useHardwareKeyboardCommand("focusSearch", () => {
    if (search) input.current?.focus();
    else setSearch(true);
    return true;
  });
  const title = (
    <AppText numberOfLines={1} className="shrink font-t3-semibold text-xl">
      Nolu AI
    </AppText>
  );
  return (
    <View
      className="flex-1 bg-drawer"
      style={{
        paddingTop: insets.top + 10,
        paddingBottom: Math.max(insets.bottom + 12, clearance),
        paddingLeft: insets.left,
      }}
    >
      {Platform.OS === "ios" ? (
        <NativeStackScreenOptions
          options={{ headerShown: false, headerSearchBarOptions: undefined }}
        />
      ) : null}
      <View className="min-h-[52px] flex-row items-center gap-2 px-[20px]">
        <View className="min-w-0 flex-1">
          {search ? (
            <TextInput
              autoFocus
              ref={input}
              value={props.query}
              onChangeText={props.onQueryChange}
              placeholder={gt`Search threads`}
              accessibilityLabel={gt`Search threads`}
              autoCorrect={false}
              placeholderTextColorClassName="accent-foreground-muted"
              className="min-h-[44px] text-base text-foreground"
            />
          ) : props.supported.length > 1 ? (
            <Menu
              accessibilityLabel={gt`Environments`}
              actions={props.supported.map((env) => ({
                id: env.environmentId,
                title: env.label,
                state: env.environmentId === environmentId ? "on" : "off",
              }))}
              onPressAction={({ nativeEvent }) => {
                const env = props.supported.find(
                  (item) => item.environmentId === nativeEvent.event,
                );
                if (env) props.onPickEnvironment(env.environmentId);
              }}
            >
              <View className="min-h-[44px] flex-row items-center gap-2">
                {title}
                <SymbolView
                  name="chevron.down"
                  size={14}
                  tintColorClassName="accent-foreground-muted"
                />
              </View>
            </Menu>
          ) : (
            title
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={search ? gt`Clear search` : gt`Search threads`}
          className="size-[44px] items-center justify-center rounded-full bg-grouped-card active:opacity-60"
          onPress={() => {
            props.onQueryChange("");
            setSearch(!search);
          }}
        >
          <SymbolView
            name={search ? "xmark" : "magnifyingglass"}
            size={20}
            tintColorClassName="accent-foreground"
          />
        </Pressable>
      </View>
      <LegendList
        key={search ? "search" : "recent"}
        data={props.rows.slice(0, search ? undefined : personalTabletRecentCount)}
        extraData={activeThread}
        estimatedItemSize={46}
        keyExtractor={(row) => row.id}
        renderScrollComponent={NativeScrollView}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 18, gap: 3 }}
        ListHeaderComponent={
          !search ? (
            <View className="gap-[3px]">
              {personalTabletLinks.map((link) => {
                const active =
                  link.page === "Assistants"
                    ? selected?.name === "PersonalThreads" &&
                      selected.params &&
                      "kind" in selected.params &&
                      selected.params.kind === "dot"
                    : link.page !== "Code" && selected?.name === routes[link.page];
                return (
                  <Pressable
                    key={link.page}
                    accessibilityRole="button"
                    accessibilityState={{ selected: Boolean(active) }}
                    onPress={() => open(link.page)}
                    className={`min-h-[46px] flex-row items-center gap-[13px] rounded-[14px] px-[16px] active:bg-subtle ${active ? "bg-thread-selected" : ""}`}
                  >
                    <SymbolView name={link.icon} size={20} tintColorClassName="accent-foreground" />
                    <AppText className="flex-1 text-base">{m(link.label)}</AppText>
                  </Pressable>
                );
              })}
              <View className="mx-4 my-4 h-px bg-border" />
            </View>
          ) : null
        }
        renderItem={({ item: row }) => (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            accessibilityState={{ selected: row.id === activeThread }}
            onPress={() => props.onThread(row.id)}
            className={`min-h-[46px] justify-center rounded-[14px] px-[16px] active:bg-subtle ${row.id === activeThread ? "bg-thread-selected" : ""}`}
          >
            <AppText numberOfLines={1} className="text-base">
              {row.title}
            </AppText>
          </Pressable>
        )}
        ListEmptyComponent={
          search ? (
            <AppText className="px-4 py-3 text-base text-foreground-muted">{gt`No matches`}</AppText>
          ) : null
        }
        ListFooterComponent={
          !search ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => open("Chats")}
              className="min-h-[46px] justify-center px-[16px] active:opacity-60"
            >
              <AppText className="text-base text-foreground-muted">
                {props.rows.length ? gt`Show all` : gt`Chats`}
              </AppText>
            </Pressable>
          ) : null
        }
      />
      <View className="flex-row items-center justify-between px-[24px] pt-2">
        <Pressable
          accessibilityRole="button"
          disabled={!props.canCreate}
          accessibilityLabel={gt`New chat`}
          onPress={props.onCreate}
          className="min-h-[48px] flex-row items-center gap-2 rounded-full bg-[#286DE0] px-5 active:opacity-70 disabled:opacity-50"
        >
          <SymbolView name="square.and.pencil" size={20} tintColor="#ffffff" />
          <AppText className="font-t3-medium text-base text-white">{gt`Chat`}</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gt`Settings`}
          onPress={() => selectTab("settings")}
          className="size-[46px] items-center justify-center rounded-full bg-grouped-card active:opacity-70"
        >
          <SymbolView name="gearshape" size={21} tintColorClassName="accent-foreground" />
        </Pressable>
      </View>
    </View>
  );
}
