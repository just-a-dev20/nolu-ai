import { phoneSettingsGroups } from "@t3tools/client-runtime/phone-settings";
import { msg } from "gt-i18n";
import { Fragment, useLayoutEffect, useRef } from "react";
import { Platform } from "nitro-ui-core";
import { useNavigation, type StackNavigationProp } from "nitro-ui-navigation";
import { Text, TextInput, type TextInputRef, View } from "nitro-ui-renderer";

import { useMessages } from "../../i18n/messages.ts";
import type { SettingsRoutes } from "../../routes.ts";
import { Icon } from "../../ui/Icon.tsx";
import { MenuOverlay } from "../../ui/MenuButton.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { ScrollPage } from "../../ui/ScrollPage.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { useTheme } from "../../ui/theme.ts";
import { useTextRoles } from "../../ui/typography.ts";
import type { useSettingsEnvironmentMenu } from "./EnvironmentPicker.tsx";
import type { SettingsListRow } from "./SettingsScreen.tsx";

export function PhoneSettings(props: {
  readonly sections: readonly { readonly rows: readonly SettingsListRow[] }[];
  readonly filters: ReturnType<typeof useSettingsEnvironmentMenu>["filters"];
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
  readonly onOpen: (row: SettingsListRow) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const size = useTextRoles();
  const navigation = useNavigation<StackNavigationProp<SettingsRoutes>>();
  const insets = useSafeArea("left", "right", "top", "bottom");
  const input = useRef<TextInputRef>(null);
  const groups = phoneSettingsGroups(props.sections, props.query.trim() !== "");
  const bottom = insets.bottom + (Platform.OS === "android" ? 88 : 12);
  const tabs = navigation.getParent();
  const firstTab = tabs?.getState().routes.find((route) => route.name !== "SettingsTab");
  const button = {
    width: 46,
    height: 46,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  } as const;
  const surface = { background: theme.groupedCard, borderColor: theme.border, cornerRadius: 26 };
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
    return () => navigation.setOptions({ headerShown: true });
  }, [navigation]);

  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top + 10,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
      style={{ background: theme.screen }}
    >
      <View
        layout={{
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 20,
          paddingRight: 20,
          paddingBottom: 10,
          gap: 12,
        }}
      >
        {firstTab ? (
          <Pressable
            layout={button}
            style={surface}
            onPress={() => {
              if (navigation.canGoBack()) navigation.goBack();
              else tabs?.navigate(firstTab.name);
            }}
          >
            <Icon name="arrow.left" size={22} color={theme.foreground} />
          </Pressable>
        ) : (
          <View layout={{ width: 46 }} />
        )}
        <Text
          layout={{ flex: 1 }}
          fontSize={size("body")}
          fontWeight="semibold"
          textAlign="center"
          color={theme.foreground}
        >
          {m(msg("Settings"))}
        </Text>
        <Pressable layout={button} style={surface} onPress={() => navigation.navigate("About")}>
          <Icon name="info.circle" size={21} color={theme.foreground} />
        </Pressable>
      </View>
      <ScrollPage
        safeArea={false}
        gap={30}
        paddingTop={12}
        paddingBottom={bottom + 76}
        paddingHorizontal={20}
        keyboardFooter={
          <View
            layout={{
              position: "absolute",
              bottom,
              left: 20,
              right: 20,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingLeft: 15,
              paddingRight: props.filters ? 4 : 15,
              borderWidth: 1,
            }}
            style={{ ...surface, borderColor: theme.borderSubtle }}
          >
            <Icon name="magnifyingglass" size={18} color={theme.iconMuted} />
            <TextInput
              ref={input}
              defaultValue={props.query}
              placeholder={m(msg("Search settings"))}
              onTextChanged={(change) => props.onQueryChange(change.text)}
              layout={{ flex: 1, height: 50 }}
            />
            {props.query ? (
              <Pressable
                layout={{ width: 32, height: 44, alignItems: "center", justifyContent: "center" }}
                onPress={() => {
                  input.current?.setText("");
                  props.onQueryChange("");
                }}
              >
                <Icon name="xmark.circle.fill" size={18} color={theme.iconMuted} />
              </Pressable>
            ) : null}
            {props.filters ? (
              <View
                layout={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
              >
                <Icon name="line.3.horizontal.decrease" size={20} color={theme.foreground} />
                <MenuOverlay
                  {...props.filters}
                  accessibilityTitle={m(msg("Filter settings environments and projects"))}
                />
              </View>
            ) : null}
          </View>
        }
      >
        {groups.length === 0 ? (
          <Text key="empty" fontSize={size("body")} color={theme.muted} numberOfLines={0}>
            {m(msg`No settings match “${{ query: props.query.trim() }}”.`)}
          </Text>
        ) : null}
        {groups.map((group) => (
          <View key={group[0]!.id} layout={{ overflow: "hidden", borderWidth: 1 }} style={surface}>
            {group.map((row, index) => {
              const disabled = row.disabled === true || !row.open;
              const color = disabled
                ? theme.tertiary
                : row.id === "providers"
                  ? theme.primaryText
                  : theme.foreground;
              return (
                <Fragment key={row.id}>
                  {index > 0 ? (
                    <View layout={{ height: 1 }} style={{ background: theme.border }} />
                  ) : null}
                  <Pressable
                    disabled={disabled}
                    onPress={() => props.onOpen(row)}
                    layout={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      minHeight: 52,
                      paddingLeft: 15,
                      paddingRight: 15,
                      paddingTop: 12,
                      paddingBottom: 12,
                    }}
                  >
                    <Icon name={row.icon} size={22} color={color} />
                    <View layout={{ flex: 1, gap: 4 }}>
                      <Text fontSize={size("body")} color={color} numberOfLines={0}>
                        {row.title}
                      </Text>
                      {row.id === "appearance" ? (
                        <Text fontSize={size("footnote")} color={theme.muted} numberOfLines={0}>
                          {[
                            m(msg("Themes")),
                            m(msg({ context: "settings row for the app typeface" })`Font`),
                            m(msg("Text size")),
                          ].join(" · ")}
                        </Text>
                      ) : null}
                    </View>
                    {row.detail ? (
                      <Text
                        layout={{ maxWidth: "40%", flexShrink: 1 }}
                        fontSize={size("body")}
                        color={theme.muted}
                        numberOfLines={1}
                      >
                        {row.detail}
                      </Text>
                    ) : null}
                    <Icon name="chevron.right" size={13} color={theme.chevron} />
                  </Pressable>
                </Fragment>
              );
            })}
          </View>
        ))}
      </ScrollPage>
    </View>
  );
}
