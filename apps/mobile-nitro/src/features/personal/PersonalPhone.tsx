import {
  personalPhoneShortcutRows,
  personalPhoneTabs,
  type PersonalPhonePage,
} from "@t3tools/client-runtime/personal-phone";
import { msg } from "gt-i18n";
import { useState, type ReactNode } from "react";
import { Text, TextInput, View } from "nitro-ui-renderer";

import { useMessages } from "../../i18n/messages.ts";
import { openAppLink } from "../../navigation/rootNavigation.ts";
import { ActivityIndicator } from "../../ui/ActivityIndicator.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { ScrollPage } from "../../ui/ScrollPage.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { useTheme } from "../../ui/theme.ts";

export function PersonalPhoneHome(props: {
  readonly canCreate: boolean;
  readonly creating: boolean;
  readonly onCreate: () => void;
  readonly onHistory: () => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const insets = useSafeArea("top", "left", "right");
  const [hour] = useState(() => new Date().getHours());
  const greeting =
    hour < 12
      ? m(msg("Good morning"))
      : hour < 18
        ? m(msg("Good afternoon"))
        : m(msg("Good evening"));
  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top,
        paddingLeft: insets.left + 18,
        paddingRight: insets.right + 18,
      }}
    >
      <View layout={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 5 }}>
        <Text fontSize={22} fontWeight="medium" color={theme.foreground} textAlign="center">
          {greeting} 👋
        </Text>
        <Text fontSize={19} color={theme.muted} numberOfLines={0} textAlign="center">
          {props.canCreate
            ? m(msg("What would you like to do first?"))
            : m(msg("Read-only access on this environment."))}
        </Text>
      </View>
      <Pressable
        onPress={props.canCreate ? props.onCreate : props.onHistory}
        disabled={props.creating}
        layout={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 54,
          paddingLeft: 18,
          paddingRight: 18,
          borderWidth: 1,
        }}
        style={{
          background: theme.composerSurface,
          borderColor: theme.borderSubtle,
          cornerRadius: 27,
        }}
      >
        <Icon
          name={props.canCreate ? "plus" : "line.3.horizontal"}
          size={22}
          color={theme.foreground}
        />
        <Text layout={{ flex: 1 }} fontSize={17} color={theme.foreground} textAlign="center">
          {props.canCreate ? m(msg("New chat")) : m(msg("Chats"))}
        </Text>
        {props.creating ? (
          <ActivityIndicator />
        ) : (
          <Icon name="arrow.right" size={22} color={theme.muted} />
        )}
      </Pressable>
    </View>
  );
}

export function PersonalPhoneMore(props: {
  readonly onHistory: () => void;
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const rows = personalPhoneShortcutRows(m, props.query);
  return (
    <PersonalSearch query={props.query} onQueryChange={props.onQueryChange} gap={16}>
      {rows.map((row) => (
        <View key={row[0]!.page} layout={{ flexDirection: "row", gap: 16 }}>
          {row.map(({ page, title, icon, color }) => (
            <Pressable
              key={page}
              onPress={() =>
                page === "Chats"
                  ? props.onHistory()
                  : openAppLink({ kind: "settings", screen: { name: page } })
              }
              layout={{
                flex: 1,
                minHeight: 100,
                padding: 18,
                gap: 16,
                justifyContent: "space-between",
                borderWidth: 1,
              }}
              style={{
                background: theme.composerSurface,
                borderColor: theme.borderSubtle,
                cornerRadius: 22,
              }}
            >
              <Text fontSize={17} fontWeight="medium" color={theme.foreground} numberOfLines={0}>
                {title}
              </Text>
              <Icon name={icon} color={color} size={23} />
            </Pressable>
          ))}
          {row.length === 1 ? <View layout={{ flex: 1 }} /> : null}
        </View>
      ))}
      {rows.length === 0 ? (
        <Text textAlign="center" fontSize={16} color={theme.muted}>
          {m(msg("No matches"))}
        </Text>
      ) : null}
    </PersonalSearch>
  );
}

export function PersonalSearch(props: {
  readonly placeholder?: string;
  readonly children: ReactNode;
  readonly gap?: number;
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  return (
    <ScrollPage
      paddingHorizontal={18}
      paddingTop={18}
      paddingBottom={16}
      gap={props.gap ?? 0}
      keyboardFooter={
        <View layout={{ position: "absolute", bottom: 0, left: 18, right: 18 }}>
          <View
            layout={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingLeft: 16,
              paddingRight: 16,
              borderWidth: 1,
            }}
            style={{
              background: theme.composerSurface,
              borderColor: theme.borderSubtle,
              cornerRadius: 26,
            }}
          >
            <Icon name="magnifyingglass" size={20} color={theme.foreground} />
            <TextInput
              defaultValue={props.query}
              placeholder={
                props.placeholder ?? m(msg({ context: "search field placeholder" })`Search`)
              }
              onTextChanged={(change) => props.onQueryChange(change.text)}
              layout={{ flex: 1, height: 50 }}
            />
          </View>
        </View>
      }
    >
      {props.children}
    </ScrollPage>
  );
}

export function PersonalPhoneTabs(props: {
  readonly page: PersonalPhonePage;
  readonly onSelect: (page: PersonalPhonePage) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const insets = useSafeArea("bottom");
  const labels = { home: m(msg("Home")), dot: m(msg("Assistants")), more: m(msg("More")) };
  return (
    <View
      layout={{
        flexDirection: "row",
        justifyContent: "center",
        paddingTop: 10,
        paddingBottom: Math.max(insets.bottom, 8),
        gap: 8,
      }}
    >
      {personalPhoneTabs.map(({ page, icon }) => {
        const selected = page === props.page || (page === "home" && props.page === "chat");
        const color = selected ? theme.foreground : theme.muted;
        return (
          <Pressable
            key={page}
            onPress={() => props.onSelect(page)}
            layout={{
              flex: 1,
              maxWidth: 80,
              alignItems: "center",
              justifyContent: "center",
              minHeight: 48,
              gap: 2,
              paddingLeft: 4,
              paddingRight: 4,
            }}
            style={selected ? { background: theme.subtle, cornerRadius: 24 } : undefined}
          >
            <Icon name={icon} size={21} color={color} />
            <Text fontSize={11} color={color} textAlign="center">
              {labels[page]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
