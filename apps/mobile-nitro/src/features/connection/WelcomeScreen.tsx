import { CLOUD_CONFIGURED } from "../../cloud/config.ts";
import { msg } from "gt-i18n";
import { ScrollView, ScrollViewContent, Text, useRootContext, View } from "nitro-ui-renderer";

import { WelcomeIntro } from "./WelcomeIntro.tsx";
import { useMessages } from "../../i18n/messages.ts";
import { useViewControllerSize } from "../../navigation/createSheetStackNavigator.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { useTheme } from "../../ui/theme.ts";

// Backgrounds match the edges of the welcome artwork.
const palettes = {
  dark: { background: "#18151f", foreground: "#f7f1ff", muted: "#c7bcd3", underline: "#978aa6" },
  light: { background: "#faf8fc", foreground: "#251d30", muted: "#615769", underline: "#81758d" },
} as const;

const buttonLayout = {
  minHeight: 54,
  alignSelf: "stretch",
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  paddingLeft: 16,
  paddingRight: 16,
  paddingTop: 12,
  paddingBottom: 12,
} as const;

export function WelcomeScreen(props: {
  readonly onSignIn: () => void;
  readonly onPair: () => void;
}) {
  const m = useMessages();
  const { appearance } = useTheme();
  const colors = palettes[appearance];
  const { width, height } = useViewControllerSize(useRootContext());
  const insets = useSafeArea("top", "bottom", "left", "right");
  const availableHeight = Math.max(0, height - insets.top - insets.bottom);
  const artWidth = Math.min(600, Math.max(0, width - insets.left - insets.right));
  return (
    <ScrollView
      style={{ background: colors.background }}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
    >
      <ScrollViewContent
        layout={{
          alignItems: "center",
          justifyContent: "center",
          minHeight: height,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <WelcomeIntro
          scheme={appearance}
          width={Math.min(artWidth, (Math.max(140, availableHeight - 322) * 640) / 380)}
        >
          <Text
            fontSize={32}
            lineHeight={39}
            fontWeight="bold"
            color={colors.foreground}
            numberOfLines={0}
            textAlign="center"
          >
            {m(msg`Welcome to ${{ product: "Nolu AI" }}`)}
          </Text>
          <Text
            fontSize={17}
            lineHeight={24}
            color={colors.muted}
            numberOfLines={0}
            textAlign="center"
            layout={{ marginTop: 12, maxWidth: 246 }}
          >
            {CLOUD_CONFIGURED
              ? m(msg("Sign in once to connect to all your computers."))
              : m(msg("Scan QR code"))}
          </Text>
          <Pressable
            onPress={CLOUD_CONFIGURED ? props.onSignIn : props.onPair}
            layout={{
              marginTop: 36,
              ...buttonLayout,
            }}
            style={{ background: colors.foreground, cornerRadius: 18 }}
          >
            <Text
              fontSize={17}
              fontWeight="bold"
              color={colors.background}
              numberOfLines={0}
              textAlign="center"
              layout={{ flexShrink: 1 }}
            >
              {CLOUD_CONFIGURED
                ? m(msg`Sign in to ${{ product: "Nolu Connect" }}`)
                : m(msg("Add Environment"))}
            </Text>
            <Icon name="arrow.right" size={17} color={colors.background} />
          </Pressable>
          {CLOUD_CONFIGURED ? (
            <Pressable onPress={props.onPair} layout={{ ...buttonLayout, marginTop: 6 }}>
              <View layout={{ maxWidth: "100%" }}>
                <Text fontSize={15} color={colors.muted} numberOfLines={0} textAlign="center">
                  {m(msg("Connect locally instead"))}
                </Text>
                <View layout={{ height: 1 }} style={{ background: colors.underline }} />
              </View>
            </Pressable>
          ) : null}
        </WelcomeIntro>
      </ScrollViewContent>
    </ScrollView>
  );
}
