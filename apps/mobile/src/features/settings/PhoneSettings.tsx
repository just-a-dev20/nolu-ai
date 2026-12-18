import { useNavigation } from "@react-navigation/native";
import { phoneSettingsGroups } from "@t3tools/client-runtime/phone-settings";
import { useGT } from "gt-react-native";
import { useRef, type ComponentProps } from "react";
import { Platform, Pressable, TextInput, type TextInputInstance, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText } from "../../components/ui/AppText";
import { EmptyState } from "../../components/ui/EmptyState";
import { Menu } from "../../components/ui/Menu";
import {
  findAppBarMenuItem,
  menuActionsFromAppBarItems,
} from "../../components/ui/menuActionItems";
import { ScreenScrollView } from "../../components/ui/ScreenScrollView";
import { useHardwareBack } from "../../lib/backHandler";
import { NativeStackScreenOptions } from "../../native/StackHeader";
import { useHardwareKeyboardCommand } from "../keyboard/hardwareKeyboardCommands";
import { useSoftKeyboardShowing } from "../keyboard/useSoftKeyboardShowing";
import { useSelectWorkspaceTab } from "../layout/workspace/useSelectWorkspaceTab";
import {
  useWorkspaceTabControls,
  useWorkspaceTabsSelector,
} from "../layout/workspace/WorkspaceTabsContext";
import { useSettingsEnvironmentMenu } from "./components/SettingsEnvironmentFilterHeader";
import type { SettingsRow } from "./components/SettingsRow";
import { openSettings } from "./settings-navigation";

type Row = ComponentProps<typeof SettingsRow> & { readonly id: string };

export function PhoneSettings(props: {
  readonly sections: readonly { readonly rows: readonly Row[] }[];
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
}) {
  const gt = useGT();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useSoftKeyboardShowing();
  const clearance = useWorkspaceTabControls()?.bottomClearance ?? 0;
  const selectTab = useSelectWorkspaceTab();
  const selectedTab = useWorkspaceTabsSelector((state) => state.selectedTab);
  const menu = useSettingsEnvironmentMenu();
  const input = useRef<TextInputInstance>(null);
  const groups = phoneSettingsGroups(props.sections, props.query.trim() !== "");
  const clear = () => {
    props.onQueryChange("");
    input.current?.blur();
  };
  useHardwareBack(props.query.length > 0, () => {
    clear();
    return true;
  });
  useHardwareKeyboardCommand("focusSearch", () => {
    input.current?.focus();
    return true;
  });
  const button =
    "size-[46px] items-center justify-center rounded-full border border-border bg-grouped-card active:opacity-60";
  return (
    <KeyboardAvoidingView
      automaticOffset
      behavior="height"
      className="flex-1 bg-screen"
      style={{ paddingTop: insets.top + 10, paddingLeft: insets.left, paddingRight: insets.right }}
    >
      {Platform.OS === "android" ? (
        <NativeStackScreenOptions options={{ headerShown: false }} />
      ) : null}
      <View className="flex-row items-center gap-3 px-[20px] pb-[10px]">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gt`Back`}
          className={button}
          onPress={() => {
            if (navigation.canGoBack()) navigation.goBack();
            else selectTab(selectedTab ?? "threads");
          }}
        >
          <SymbolView name="arrow.left" size={22} tintColorClassName="accent-foreground" />
        </Pressable>
        <AppText className="flex-1 text-center font-t3-semibold text-base">{gt`Settings`}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gt`About`}
          className={button}
          onPress={() => openSettings(navigation, "SettingsAbout")}
        >
          <SymbolView name="info.circle" size={21} tintColorClassName="accent-foreground" />
        </Pressable>
      </View>
      <ScreenScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 24,
          gap: 30,
        }}
      >
        {groups.length === 0 ? (
          <EmptyState
            variant="plain"
            title={gt`No results`}
            detail={gt`No settings match “${{ query: props.query.trim() }}”.`}
          />
        ) : null}
        {groups.map((group) => (
          <View
            key={group[0]!.id}
            className="overflow-hidden rounded-[26px] border border-border bg-grouped-card"
          >
            {group.map((row, index) => {
              const disabled = row.disabled === true;
              const accent = row.id === "SettingsProviderAccounts" && !disabled;
              return (
                <Pressable
                  key={row.id}
                  accessibilityRole="button"
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() =>
                    row.target ? openSettings(navigation, row.target) : row.onPress?.()
                  }
                  className={`min-h-[52px] flex-row items-center gap-[12px] px-[15px] py-[12px] active:bg-subtle ${index ? "border-t border-border" : ""} ${disabled ? "opacity-45" : ""}`}
                >
                  {row.icon ? (
                    <SymbolView
                      name={row.icon}
                      size={22}
                      tintColorClassName={accent ? "accent-primary-text" : "accent-foreground"}
                    />
                  ) : null}
                  <View className="min-w-0 flex-1 gap-1">
                    <AppText className={accent ? "text-base text-primary-text" : "text-base"}>
                      {row.label}
                    </AppText>
                    {row.id === "SettingsAppearance" ? (
                      <AppText className="text-sm text-foreground-muted">
                        {[
                          gt`Themes`,
                          gt({ context: "settings row for the app typeface" })`Font`,
                          gt`Text size`,
                        ].join(" · ")}
                      </AppText>
                    ) : null}
                  </View>
                  {row.value ? (
                    <AppText
                      numberOfLines={1}
                      className="max-w-[40%] shrink text-base text-foreground-muted"
                    >
                      {row.value}
                    </AppText>
                  ) : null}
                  <SymbolView
                    name="chevron.right"
                    size={13}
                    tintColorClassName="accent-chevron"
                    weight="semibold"
                  />
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScreenScrollView>
      <View
        style={{
          paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, clearance, 12),
        }}
        className="px-[20px] pt-2"
      >
        <View className="min-h-[52px] flex-row items-center gap-3 rounded-full border border-border-subtle bg-grouped-card pl-[15px] pr-1 shadow-sm">
          <SymbolView name="magnifyingglass" size={18} tintColorClassName="accent-icon-muted" />
          <TextInput
            ref={input}
            value={props.query}
            onChangeText={props.onQueryChange}
            accessibilityLabel={gt`Search settings`}
            placeholder={gt`Search settings`}
            placeholderTextColorClassName="accent-foreground-muted"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            className="min-h-[48px] min-w-0 flex-1 font-sans text-base text-foreground"
          />
          {props.query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={gt`Clear search`}
              hitSlop={8}
              onPress={clear}
            >
              <SymbolView
                name="xmark.circle.fill"
                size={18}
                tintColorClassName="accent-icon-muted"
              />
            </Pressable>
          ) : null}
          <Menu
            accessibilityRole="button"
            accessibilityLabel={menu.title}
            actions={menuActionsFromAppBarItems(menu.items)}
            onPressAction={({ nativeEvent }) =>
              findAppBarMenuItem(menu.items, nativeEvent.event)?.onPress()
            }
          >
            <View className="size-[44px] items-center justify-center">
              <SymbolView name={menu.icon} size={20} tintColorClassName="accent-foreground" />
            </View>
          </Menu>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
