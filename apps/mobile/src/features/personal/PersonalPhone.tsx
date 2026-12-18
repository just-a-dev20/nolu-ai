import { useNavigation } from "@react-navigation/native";
import {
  personalPhoneShortcutRows,
  personalPhoneTabs,
  type PersonalPhonePage,
} from "@t3tools/client-runtime/personal-phone";
import { useGT, useMessages } from "gt-react-native";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, type TextInputInstance, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppActivityIndicator } from "../../components/ui/AppActivityIndicator";
import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { ScreenScrollView } from "../../components/ui/ScreenScrollView";
import { SearchField } from "../../components/ui/SearchField";
import { useBarOverlap } from "../../components/ui/useBarInset";
import { openSettings } from "../settings/settings-navigation";

export function PersonalPhoneHome(props: {
  readonly canCreate: boolean;
  readonly creating: boolean;
  readonly onCreate: () => void;
  readonly onHistory: () => void;
}) {
  const gt = useGT();
  const top = useBarOverlap();
  const [hour] = useState(() => new Date().getHours());
  const greeting = hour < 12 ? gt`Good morning` : hour < 18 ? gt`Good afternoon` : gt`Good evening`;
  return (
    <View className="flex-1 px-5" style={{ paddingTop: top }}>
      <View className="flex-1 items-center justify-center gap-1">
        <Text className="text-center font-t3-medium text-2xl text-foreground">{greeting} 👋</Text>
        <Text className="text-center text-xl text-foreground-muted">
          {props.canCreate
            ? gt`What would you like to do first?`
            : gt`Read-only access on this environment.`}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: props.creating }}
        disabled={props.creating}
        onPress={props.canCreate ? props.onCreate : props.onHistory}
        className="min-h-[54px] flex-row items-center gap-3 rounded-full border border-border-subtle bg-surface px-5 active:opacity-70"
      >
        <SymbolView
          name={props.canCreate ? "plus" : "line.3.horizontal"}
          size={22}
          tintColorClassName="accent-foreground"
        />
        <Text className="flex-1 text-center text-lg text-foreground">
          {props.canCreate ? gt`New chat` : gt`Chats`}
        </Text>
        {props.creating ? (
          <AppActivityIndicator colorClassName="accent-icon-muted" />
        ) : (
          <SymbolView name="arrow.right" size={22} tintColorClassName="accent-foreground-muted" />
        )}
      </Pressable>
    </View>
  );
}

const settingsPages = {
  Projects: "SettingsProjectOverview",
  ScheduledTasks: "SettingsScheduledTasks",
  Providers: "SettingsProviderAccounts",
  Environments: "SettingsEnvironments",
  Voice: "SettingsVoice",
  Appearance: "SettingsAppearance",
} as const;

export function PersonalPhoneMore(props: {
  readonly onHistory: () => void;
  readonly query: string;
}) {
  const gt = useGT();
  const navigation = useNavigation();
  const rows = personalPhoneShortcutRows(useMessages(), props.query);
  return (
    <ScreenScrollView
      className="flex-1"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 18, gap: 16 }}
    >
      {rows.map((row) => (
        <View key={row[0]!.page} className="flex-row gap-4">
          {row.map(({ page, title, icon, color }) => (
            <Pressable
              key={page}
              accessibilityRole="button"
              onPress={() =>
                page === "Chats" ? props.onHistory() : openSettings(navigation, settingsPages[page])
              }
              className="min-h-[100px] flex-1 justify-between gap-4 rounded-[22px] border border-border-subtle bg-surface p-5 active:opacity-70"
            >
              <Text className="font-t3-medium text-lg text-foreground">{title}</Text>
              <SymbolView name={icon} tintColor={color} size={23} />
            </Pressable>
          ))}
          {row.length === 1 ? <View className="flex-1" /> : null}
        </View>
      ))}
      {rows.length === 0 ? (
        <Text className="text-center text-base text-foreground-muted">{gt`No matches`}</Text>
      ) : null}
    </ScreenScrollView>
  );
}

export function PersonalSearch(props: {
  readonly placeholder?: string;
  readonly bottomInset?: number;
  readonly children: ReactNode;
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
}) {
  const gt = useGT();
  const inputRef = useRef<TextInputInstance>(null);
  return (
    <KeyboardAvoidingView automaticOffset behavior="height" className="flex-1">
      {props.children}
      <View className="flex-row px-5" style={{ paddingBottom: props.bottomInset ?? 0 }}>
        <SearchField
          inputRef={inputRef}
          autoFocus={false}
          accessibilityLabel={props.placeholder ?? gt`Filter by name`}
          clearAccessibilityLabel={gt`Clear search`}
          placeholder={props.placeholder ?? gt({ context: "search field placeholder" })`Search`}
          value={props.query}
          onChangeText={props.onQueryChange}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

export function PersonalPhoneTabs(props: {
  readonly page: PersonalPhonePage;
  readonly onSelect: (page: PersonalPhonePage) => void;
}) {
  const gt = useGT();
  const insets = useSafeAreaInsets();
  const labels = { home: gt`Home`, dot: gt`Assistants`, more: gt`More` };
  return (
    <View
      className="flex-row justify-center gap-5 pt-3"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      {personalPhoneTabs.map(({ page, icon }) => {
        const selected = page === props.page || (page === "home" && props.page === "chat");
        return (
          <Pressable
            key={page}
            accessibilityRole="tab"
            accessibilityLabel={labels[page]}
            accessibilityState={{ selected }}
            onPress={() => props.onSelect(page)}
            className={`h-[44px] w-[64px] items-center justify-center rounded-full active:opacity-70 ${selected ? "bg-subtle" : ""}`}
          >
            <SymbolView
              name={icon}
              size={23}
              tintColorClassName={selected ? "accent-foreground" : "accent-foreground-muted"}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
