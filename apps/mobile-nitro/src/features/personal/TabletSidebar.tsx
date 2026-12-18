import {
  personalTabletLinks,
  personalTabletRecentCount,
  type PersonalTabletPage,
} from "@t3tools/client-runtime/personal-phone";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { msg } from "gt-i18n";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useNavigation, type StackNavigationProp } from "nitro-ui-navigation";
import { Text, TextInput, View } from "nitro-ui-renderer";

import { useHardwareKeyboardCommand } from "../keyboard/hardwareKeyboardCommands.ts";
import { useMessages } from "../../i18n/messages.ts";
import { openAppLink, useSelectedSplitDetail } from "../../navigation/rootNavigation.ts";
import { selectSplitDetail } from "../../navigation/splitView.ts";
import type { DetailRoutes, SettingsRoutes } from "../../routes.ts";
import { Icon } from "../../ui/Icon.tsx";
import { MenuOverlay } from "../../ui/MenuButton.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { ScrollPage } from "../../ui/ScrollPage.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { useTheme } from "../../ui/theme.ts";
import { useTextRoles } from "../../ui/typography.ts";
import type { NitroPersonalEnvironment } from "./PersonalThreadsScreen.tsx";

type SearchInput = { focus(): void };

type Routes = DetailRoutes &
  Pick<SettingsRoutes, "ScheduledTasks" | "Projects" | "Providers" | "Appearance">;
export function TabletSidebar(props: {
  readonly environment: NitroPersonalEnvironment;
  readonly supported: readonly NitroPersonalEnvironment[];
  readonly onPickEnvironment: (id: NitroPersonalEnvironment["environmentId"]) => void;
  readonly rows: readonly EnvironmentThreadShell[];
  readonly onThread: (row: EnvironmentThreadShell) => void;
  readonly onCode: () => void;
  readonly onCreate: () => void;
  readonly canCreate: boolean;
  readonly query: string;
  readonly onQueryChange: (text: string) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const size = useTextRoles();
  const insets = useSafeArea("left", "right", "top", "bottom");
  const navigation = useNavigation<StackNavigationProp<Routes>>();
  const [search, setSearch] = useState(false);
  const input = useRef<SearchInput | null>(null);
  const focusSearch = useCallback((view: SearchInput | null) => {
    input.current = view;
    view?.focus();
  }, []);
  useHardwareKeyboardCommand("focusSearch", () => {
    if (search) input.current?.focus();
    else setSearch(true);
    return true;
  });
  const selected = useSelectedSplitDetail("Chats");
  const { environmentId } = props.environment;
  const open = (page: PersonalTabletPage) => {
    if (page === "Code") return props.onCode();
    if (page === "Assistants" || page === "Chats") {
      selectSplitDetail<Routes, "PersonalThreads">(navigation, "sidebar", "PersonalThreads", {
        kind: page === "Assistants" ? "dot" : "chat",
        environmentId,
      });
    } else selectSplitDetail<Routes, typeof page>(navigation, "sidebar", page);
  };
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
    return () => navigation.setOptions({ headerShown: true });
  }, [navigation]);
  const circle = { width: 44, height: 44, alignItems: "center", justifyContent: "center" } as const;
  const button = { background: theme.groupedCard, cornerRadius: 22 };
  const item = {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 46,
    paddingLeft: 16,
    paddingRight: 16,
    gap: 13,
  } as const;
  const highlight = { background: theme.threadSelected, cornerRadius: 14 };
  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top + 10,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingBottom: insets.bottom + 12,
      }}
      style={{ background: theme.drawer }}
    >
      <View
        layout={{
          minHeight: 52,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingLeft: 20,
          paddingRight: 20,
        }}
      >
        {search ? (
          <TextInput
            ref={focusSearch}
            defaultValue={props.query}
            placeholder={m(msg("Search threads"))}
            onTextChanged={(change) => props.onQueryChange(change.text)}
            layout={{ flex: 1, height: 44 }}
          />
        ) : (
          <View
            layout={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <Text fontSize={size("title")} fontWeight="semibold" color={theme.foreground}>
              Nolu AI
            </Text>
            {props.supported.length > 1 ? (
              <>
                <Icon name="chevron.down" size={14} color={theme.muted} />
                <MenuOverlay
                  accessibilityTitle={m(msg("Environments"))}
                  items={props.supported.map((env) => ({
                    id: env.environmentId,
                    title: env.label,
                    group: "",
                    on: env.environmentId === environmentId,
                  }))}
                  onSelect={(id) => {
                    const env = props.supported.find((item) => item.environmentId === id);
                    if (env) props.onPickEnvironment(env.environmentId);
                  }}
                />
              </>
            ) : null}
          </View>
        )}
        <Pressable
          layout={circle}
          style={button}
          onPress={() => {
            props.onQueryChange("");
            setSearch(!search);
          }}
        >
          <Icon name={search ? "xmark" : "magnifyingglass"} size={20} color={theme.foreground} />
        </Pressable>
      </View>
      <ScrollPage safeArea={false} paddingHorizontal={10} gap={3} paddingBottom={18} lazy={true}>
        {!search ? (
          <>
            {personalTabletLinks.map((link) => {
              const active =
                link.page === "Assistants"
                  ? selected?.name === "PersonalThreads" && selected.params.kind === "dot"
                  : selected?.name === link.page;
              return (
                <Pressable
                  key={link.page}
                  layout={item}
                  style={active ? highlight : undefined}
                  onPress={() => open(link.page)}
                >
                  <Icon name={link.icon} size={20} color={theme.foreground} />
                  <Text
                    layout={{ flex: 1 }}
                    fontSize={size("body")}
                    color={theme.foreground}
                    numberOfLines={0}
                  >
                    {m(link.label)}
                  </Text>
                </Pressable>
              );
            })}
            <View
              key="divider"
              layout={{
                marginLeft: 16,
                marginRight: 16,
                marginTop: 16,
                marginBottom: 16,
                height: 1,
              }}
              style={{ background: theme.border }}
            />
          </>
        ) : null}
        {props.rows.slice(0, search ? undefined : personalTabletRecentCount).map((row) => (
          <Pressable
            key={row.id}
            layout={item}
            style={
              selected?.name === "Thread" &&
              selected.params.environmentId === environmentId &&
              selected.params.threadId === row.id
                ? highlight
                : undefined
            }
            onPress={() => props.onThread(row)}
          >
            <Text
              layout={{ flex: 1 }}
              fontSize={size("body")}
              numberOfLines={1}
              color={theme.foreground}
            >
              {row.title}
            </Text>
          </Pressable>
        ))}
        {search && !props.rows.length ? (
          <Text key="empty" layout={{ padding: 16 }} fontSize={size("body")} color={theme.muted}>
            {m(msg("No matches"))}
          </Text>
        ) : null}
        {!search ? (
          <Pressable key="all" layout={item} onPress={() => open("Chats")}>
            <Text fontSize={size("body")} color={theme.muted}>
              {props.rows.length ? m(msg("Show all")) : m(msg("Chats"))}
            </Text>
          </Pressable>
        ) : null}
      </ScrollPage>
      <View
        layout={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingLeft: 24,
          paddingRight: 24,
          paddingTop: 8,
        }}
      >
        <Pressable
          layout={{ ...item, minHeight: 48, gap: 8, paddingLeft: 20, paddingRight: 20 }}
          style={{ background: "#286DE0", cornerRadius: 24, opacity: props.canCreate ? 1 : 0.5 }}
          disabled={!props.canCreate}
          onPress={props.onCreate}
        >
          <Icon name="square.and.pencil" size={20} color="#ffffff" />
          <Text fontSize={size("body")} fontWeight="medium" color="#ffffff">
            {m(msg("Chat"))}
          </Text>
        </Pressable>
        <Pressable
          layout={circle}
          style={button}
          onPress={() => openAppLink({ kind: "settings", screen: { name: "Settings" } })}
        >
          <Icon name="gearshape" size={21} color={theme.foreground} />
        </Pressable>
      </View>
    </View>
  );
}
