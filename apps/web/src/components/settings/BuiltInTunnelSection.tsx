import {
  AuthEnvironmentMaintainScope,
  type BuiltInTunnelMode,
  type BuiltInTunnelStatus,
  type EnvironmentId,
} from "@t3tools/contracts";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { CheckIcon, CopyIcon, ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { T, useGT, useMessages, Var } from "gt-react";

import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import { useEnvironmentQuery } from "~/state/query";
import { serverEnvironment } from "~/state/server";
import { readEnvironmentScope, useEnvironmentScope } from "~/state/session";
import { useAtomCommand } from "~/state/use-atom-command";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

function phaseBadgeVariant(
  phase: BuiltInTunnelStatus["phase"],
): "secondary" | "info" | "success" | "error" {
  switch (phase) {
    case "running":
      return "success";
    case "installing":
    case "starting":
      return "info";
    case "error":
      return "error";
    case "off":
      return "secondary";
  }
}

export function BuiltInTunnelSection({
  environmentId,
  managedDenial,
}: {
  readonly environmentId: EnvironmentId;
  readonly managedDenial?: string | null | undefined;
}) {
  const gt = useGT();
  const messages = useMessages();
  const searchableSetting = useSearchableSetting();
  const canMaintain = useEnvironmentScope(environmentId, AuthEnvironmentMaintainScope);
  const tunnelQuery = useEnvironmentQuery(
    serverEnvironment.builtInTunnelStatus({ environmentId, input: {} }),
    messages,
  );
  const configureTunnel = useAtomCommand(serverEnvironment.configureBuiltInTunnel, {
    reportFailure: false,
  });

  const status = tunnelQuery.data;
  const [draftMode, setDraftMode] = useState<BuiltInTunnelMode | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [publicUrlInput, setPublicUrlInput] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const { copyToClipboard, isCopied } = useCopyToClipboard();

  const effectiveMode: BuiltInTunnelMode = draftMode ?? status?.mode ?? "off";
  const effectivePublicUrlInput = publicUrlInput ?? status?.configuredPublicUrl ?? "";
  const isDisabled = !canMaintain || isSaving || (managedDenial != null && effectiveMode === "off");

  const phaseLabel = (() => {
    switch (status?.phase ?? "off") {
      case "running":
        return gt`Connected`;
      case "installing":
        return gt`Installing cloudflared…`;
      case "starting":
        return gt`Starting…`;
      case "error":
        return gt`Error`;
      case "off":
        return gt`Off`;
    }
  })();

  const modeLabel = (mode: BuiltInTunnelMode) => {
    switch (mode) {
      case "off":
        return gt({ context: "tunnel mode off" })`Off`;
      case "quick":
        return gt`Quick Tunnel (free, no account)`;
      case "token":
        return gt`Named Tunnel (Cloudflare token)`;
    }
  };

  const applyConfiguration = async (input: {
    readonly mode: BuiltInTunnelMode;
    readonly token?: string | null;
    readonly publicUrl?: string | null;
    readonly clearSavedToken?: boolean;
  }) => {
    if (!readEnvironmentScope(environmentId, AuthEnvironmentMaintainScope)) return;
    setIsSaving(true);
    setMutationError(null);
    const result = await configureTunnel({ environmentId, input });
    setIsSaving(false);
    if (result._tag === "Failure") {
      if (isAtomCommandInterrupted(result)) return;
      const failure = squashAtomCommandFailure(result);
      const message =
        failure instanceof Error
          ? (errorDisplayMessage(failure, messages) ?? failure.message)
          : gt`Could not update the built-in tunnel.`;
      setMutationError(message);
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt`Could not update tunnel`,
          description: message,
        }),
      );
      return;
    }
    setDraftMode(null);
    setTokenInput("");
    setPublicUrlInput(null);
  };

  const handleModeChange = (nextMode: BuiltInTunnelMode) => {
    setMutationError(null);
    if (nextMode === "off") {
      setDraftMode(null);
      void applyConfiguration({ mode: "off" });
      return;
    }
    if (nextMode === "quick") {
      setDraftMode(null);
      void applyConfiguration({ mode: "quick" });
      return;
    }
    // Named Tunnel needs a token before starting if none is saved yet.
    setDraftMode("token");
    if (status?.hasSavedToken) {
      void applyConfiguration({ mode: "token" });
    }
  };

  const handleSaveNamedTunnel = () => {
    const trimmedToken = tokenInput.trim();
    const trimmedUrl = effectivePublicUrlInput.trim();
    void applyConfiguration({
      mode: "token",
      ...(trimmedToken.length > 0 ? { token: trimmedToken } : {}),
      publicUrl: trimmedUrl.length > 0 ? trimmedUrl : null,
    });
  };

  const handleClearSavedToken = () => {
    setTokenInput("");
    setPublicUrlInput("");
    setDraftMode(null);
    void applyConfiguration({ mode: "off", clearSavedToken: true, publicUrl: null });
  };

  const displayedError = mutationError ?? status?.error ?? tunnelQuery.error;
  const publicUrl = status?.publicUrl ?? null;

  return (
    <>
      <SettingsRow
        {...searchableSetting("built-in-tunnel")}
        title={
          <span className="flex flex-wrap items-center gap-1.5">
            <span>{searchableSetting("built-in-tunnel").title}</span>
            <Badge variant={phaseBadgeVariant(status?.phase ?? "off")}>{phaseLabel}</Badge>
          </span>
        }
        description={
          publicUrl
            ? gt`Reachable over HTTPS at ${{ url: publicUrl }} without hosting a relay or occupying your device VPN.`
            : gt`Runs Cloudflare Tunnel directly inside Nolu AI so you can connect from any device without a separate tunnel process or VPN conflict.`
        }
        managed={status?.mode === "off" ? (managedDenial ?? undefined) : undefined}
        status={
          <div className="space-y-2">
            {publicUrl ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/30 px-2.5 py-1.5 text-xs">
                <ShieldCheckIcon
                  aria-hidden
                  className="size-3.5 shrink-0 text-success-foreground"
                />
                <code className="min-w-0 flex-1 truncate font-mono text-foreground">
                  {publicUrl}
                </code>
                <Button size="xs" variant="ghost" onClick={() => copyToClipboard(publicUrl)}>
                  {isCopied ? <CheckIcon className="size-3" /> : <CopyIcon className="size-3" />}
                  {isCopied ? gt`Copied` : gt`Copy URL`}
                </Button>
              </div>
            ) : null}
            {status?.mode === "quick" && publicUrl ? (
              <p className="text-xs text-muted-foreground">
                <T>
                  Connected devices automatically learn this HTTPS route. Quick Tunnel URLs change
                  when the server restarts. Use a Named Tunnel for a permanent domain.
                </T>
              </p>
            ) : null}
            {status?.protocol ? (
              <p className="text-xs text-muted-foreground">
                {status.binaryVersion ? (
                  <T>
                    Transport: <Var>{status.protocol.toUpperCase()}</Var> · cloudflared{" "}
                    <Var>{status.binaryVersion}</Var>
                  </T>
                ) : (
                  <T>
                    Transport: <Var>{status.protocol.toUpperCase()}</Var>
                  </T>
                )}
              </p>
            ) : null}
            {displayedError ? (
              <span className="block text-xs text-destructive">{displayedError}</span>
            ) : null}
          </div>
        }
        control={
          <Select
            value={effectiveMode}
            onValueChange={(value) => {
              if (value === "off" || value === "quick" || value === "token") {
                handleModeChange(value);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-full sm:w-64"
              aria-label={gt`Built-in Cloudflare Tunnel mode`}
              disabled={isDisabled}
            >
              <SelectValue>{modeLabel(effectiveMode)}</SelectValue>
            </SelectTrigger>
            <SelectPopup align="end" alignItemWithTrigger={false}>
              <SelectItem hideIndicator value="off">
                {modeLabel("off")}
              </SelectItem>
              <SelectItem hideIndicator value="quick">
                {modeLabel("quick")}
              </SelectItem>
              <SelectItem hideIndicator value="token">
                {modeLabel("token")}
              </SelectItem>
            </SelectPopup>
          </Select>
        }
      />
      {effectiveMode === "token" && canMaintain ? (
        <div className="space-y-3 border-t border-border/50 bg-muted/20 px-3 py-3 sm:px-4">
          <div className="space-y-1.5">
            <label
              htmlFor={`built-in-tunnel-token-${environmentId}`}
              className="block text-xs font-medium text-foreground"
            >
              <T>Cloudflare Tunnel token</T>
            </label>
            <Input
              id={`built-in-tunnel-token-${environmentId}`}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={tokenInput}
              disabled={isSaving}
              onChange={(event) => setTokenInput(event.target.value)}
              placeholder={
                status?.hasSavedToken
                  ? gt`Saved on server. Paste a new token to replace.`
                  : gt`Paste token or cloudflared tunnel run --token …`
              }
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor={`built-in-tunnel-url-${environmentId}`}
              className="block text-xs font-medium text-foreground"
            >
              <T>Public HTTPS URL (optional)</T>
            </label>
            <Input
              id={`built-in-tunnel-url-${environmentId}`}
              type="url"
              autoComplete="off"
              spellCheck={false}
              value={effectivePublicUrlInput}
              disabled={isSaving}
              onChange={(event) => setPublicUrlInput(event.target.value)}
              placeholder={gt`Auto-detected from Cloudflare ingress (e.g. https://nolu.example.com)`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={isSaving || (!status?.hasSavedToken && tokenInput.trim().length === 0)}
              onClick={handleSaveNamedTunnel}
            >
              {isSaving
                ? gt`Saving…`
                : status?.mode === "token"
                  ? gt`Update tunnel`
                  : gt`Start tunnel`}
            </Button>
            {status?.hasSavedToken ? (
              <Button
                size="sm"
                variant="outline"
                disabled={isSaving}
                onClick={handleClearSavedToken}
              >
                <T>Remove saved token</T>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
