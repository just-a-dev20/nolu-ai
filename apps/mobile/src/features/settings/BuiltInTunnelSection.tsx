import { useAtomValue } from "@effect/atom-react";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  AuthEnvironmentMaintainScope,
  type BuiltInTunnelMode,
  type BuiltInTunnelStatus,
  type EnvironmentId,
} from "@t3tools/contracts";
import { AsyncResult } from "effect/reactivity";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { T, useGT, useMessages, Var } from "gt-react-native";

import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import { ListActionRow as SettingsActionRow } from "../../components/ui/ListActionRow";
import { SelectionRow } from "../../components/ui/SelectionRow";
import { StatusPill, type StatusTone } from "../../components/StatusPill";
import { copyTextWithHaptic } from "../../lib/copyTextWithHaptic";
import { serverEnvironment } from "../../state/server";
import { readEnvironmentScope, useEnvironmentScope } from "../../state/session";
import { useAtomCommand } from "../../state/use-atom-command";
import { SettingsSection } from "./components/SettingsSection";

function phaseTone(phase: BuiltInTunnelStatus["phase"], label: string): StatusTone {
  switch (phase) {
    case "running":
      return {
        label,
        pillClassName: "bg-adaptive-emerald-500-a12-a16",
        textClassName: "text-adaptive-emerald-700-300",
      };
    case "installing":
    case "starting":
      return {
        label,
        pillClassName: "bg-update",
        textClassName: "text-update-foreground",
      };
    case "error":
      return {
        label,
        pillClassName: "bg-danger",
        textClassName: "text-danger-foreground",
      };
    case "off":
      return {
        label,
        pillClassName: "bg-subtle",
        textClassName: "text-foreground-secondary",
      };
  }
}

export function BuiltInTunnelSection({
  environmentId,
  connected,
}: {
  readonly environmentId: EnvironmentId;
  readonly connected: boolean;
}) {
  const gt = useGT();
  const messages = useMessages();
  const canMaintain = useEnvironmentScope(environmentId, AuthEnvironmentMaintainScope);
  const tunnelResult = useAtomValue(
    serverEnvironment.builtInTunnelStatus({ environmentId, input: {} }),
  );
  const status = AsyncResult.getOrElse(tunnelResult, () => null);
  const configureTunnel = useAtomCommand(
    serverEnvironment.configureBuiltInTunnel,
    "built-in tunnel",
  );

  const [draftMode, setDraftMode] = useState<BuiltInTunnelMode | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [publicUrlInput, setPublicUrlInput] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const effectiveMode: BuiltInTunnelMode = draftMode ?? status?.mode ?? "off";
  const effectivePublicUrl = publicUrlInput ?? status?.configuredPublicUrl ?? "";
  const disabled = !connected || !canMaintain || saving;
  const phase = status?.phase ?? "off";

  const phaseLabel = (() => {
    switch (phase) {
      case "running":
        return gt`Connected`;
      case "installing":
        return gt`Installing…`;
      case "starting":
        return gt`Starting…`;
      case "error":
        return gt`Error`;
      case "off":
        return gt`Off`;
    }
  })();

  const applyConfiguration = async (input: {
    readonly mode: BuiltInTunnelMode;
    readonly token?: string | null;
    readonly publicUrl?: string | null;
    readonly clearSavedToken?: boolean;
  }) => {
    if (!readEnvironmentScope(environmentId, AuthEnvironmentMaintainScope)) return;
    setSaving(true);
    setError(null);
    const result = await configureTunnel({ environmentId, input });
    setSaving(false);
    if (result._tag === "Failure") {
      if (isAtomCommandInterrupted(result)) return;
      const failure = squashAtomCommandFailure(result);
      setError(
        failure instanceof Error
          ? (errorDisplayMessage(failure, messages) ?? failure.message)
          : gt`Could not update the built-in tunnel.`,
      );
      return;
    }
    setDraftMode(null);
    setTokenInput("");
    setPublicUrlInput(null);
  };

  const selectMode = (nextMode: BuiltInTunnelMode) => {
    if (disabled) return;
    setError(null);
    if (nextMode === "off" || nextMode === "quick") {
      setDraftMode(null);
      void applyConfiguration({ mode: nextMode });
      return;
    }
    setDraftMode("token");
    if (status?.hasSavedToken) {
      void applyConfiguration({ mode: "token" });
    }
  };

  const handleSaveToken = () => {
    const trimmedToken = tokenInput.trim();
    const trimmedUrl = effectivePublicUrl.trim();
    void applyConfiguration({
      mode: "token",
      ...(trimmedToken.length > 0 ? { token: trimmedToken } : {}),
      publicUrl: trimmedUrl.length > 0 ? trimmedUrl : null,
    });
  };

  const handleClearToken = () => {
    setTokenInput("");
    setPublicUrlInput("");
    setDraftMode(null);
    void applyConfiguration({ mode: "off", clearSavedToken: true, publicUrl: null });
  };

  const publicUrl = status?.publicUrl ?? null;
  const displayedError = error ?? status?.error;

  return (
    <SettingsSection
      title={gt`Built-in tunnel`}
      trailing={<StatusPill {...phaseTone(phase, phaseLabel)} size="compact" />}
    >
      <View className="gap-2 px-4 py-3">
        <Text className="text-sm text-foreground-muted">
          <T>
            Runs Cloudflare Tunnel inside Nolu AI without hosting a relay server, leaving your
            device VPN free for another VPN.
          </T>
        </Text>
        {publicUrl ? (
          <Text selectable className="font-mono text-xs text-foreground">
            {publicUrl}
          </Text>
        ) : null}
        {status?.protocol ? (
          <Text className="text-xs text-foreground-muted">
            <T>
              Transport: <Var>{status.protocol.toUpperCase()}</Var>
            </T>
          </Text>
        ) : null}
        {displayedError ? (
          <Text selectable className="text-sm text-danger-foreground">
            {displayedError}
          </Text>
        ) : null}
      </View>

      {publicUrl ? (
        <SettingsActionRow
          icon={copied ? "checkmark" : "doc.on.doc"}
          label={copied ? gt`Copied tunnel URL` : gt`Copy tunnel URL`}
          onPress={() => {
            copyTextWithHaptic(publicUrl);
            setCopied(true);
          }}
        />
      ) : null}

      <SelectionRow
        title={gt({ context: "tunnel mode off" })`Off`}
        selected={effectiveMode === "off"}
        disabled={disabled}
        onPress={() => selectMode("off")}
      />
      <SelectionRow
        title={gt`Quick Tunnel (free, no account)`}
        selected={effectiveMode === "quick"}
        disabled={disabled}
        onPress={() => selectMode("quick")}
      />
      <SelectionRow
        title={gt`Named Tunnel (Cloudflare token)`}
        selected={effectiveMode === "token"}
        disabled={disabled}
        isLast={effectiveMode !== "token" || !canMaintain}
        onPress={() => selectMode("token")}
      />

      {effectiveMode === "token" && canMaintain ? (
        <View className="gap-3 px-4 py-3">
          <View className="gap-1">
            <Text className="text-xs font-medium text-foreground-muted">
              <T>Cloudflare Tunnel token</T>
            </Text>
            <TextInput
              value={tokenInput}
              onChangeText={setTokenInput}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!disabled}
              placeholder={
                status?.hasSavedToken
                  ? gt`Saved on server. Paste a new token to replace.`
                  : gt`Paste Cloudflare Tunnel token`
              }
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </View>
          <View className="gap-1">
            <Text className="text-xs font-medium text-foreground-muted">
              <T>Public HTTPS URL (optional)</T>
            </Text>
            <TextInput
              value={effectivePublicUrl}
              onChangeText={setPublicUrlInput}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              editable={!disabled}
              placeholder={gt`Auto-detected (e.g. https://nolu.example.com)`}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Button
              tone="primary"
              size="compact"
              label={
                saving
                  ? gt`Saving…`
                  : status?.mode === "token"
                    ? gt`Update tunnel`
                    : gt`Start tunnel`
              }
              disabled={disabled || (!status?.hasSavedToken && tokenInput.trim().length === 0)}
              onPress={handleSaveToken}
            />
            {status?.hasSavedToken ? (
              <Button
                label={gt`Remove saved token`}
                tone="secondary"
                size="compact"
                disabled={disabled}
                onPress={handleClearToken}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </SettingsSection>
  );
}
