import { T, useGT } from "gt-react";

import { InlineButton } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { SettingsRow } from "./settingsLayout";

export const LUMO_CODE_LABEL = "Lumo Code";

export function LumoCodeOptions({
  config,
  onChange,
  showExecutable = false,
  managedReason,
}: {
  readonly config: Record<string, unknown>;
  readonly onChange: (config: Record<string, unknown>) => void;
  readonly showExecutable?: boolean;
  readonly managedReason?: string | undefined;
}) {
  const gt = useGT();
  const args = Array.isArray(config.commandArgs) ? config.commandArgs : [];
  const flags = [
    {
      flag: "--privacy",
      label: gt`Privacy mode`,
      description: gt`Mask personal data before sending it to the model.`,
    },
    {
      flag: "--no-sync",
      label: gt`Keep Lumo sessions local`,
      description: gt`Prevent Lumo Code from saving sessions to your Proton account.`,
    },
  ];
  return (
    <>
      {showExecutable ? (
        <SettingsRow
          title={gt`Executable`}
          description={
            <>
              <T>
                Install Lumo Code on this environment. You can also sign in with{" "}
                <code className="whitespace-nowrap">lumo login</code>.
              </T>{" "}
              <InlineButton
                render={
                  <a
                    href="https://developer.proton.me/lumo-code/guides/get-started"
                    target="_blank"
                    rel="noreferrer noopener"
                  />
                }
              >
                <T>Open docs</T>
              </InlineButton>
            </>
          }
          control={
            <Input
              size="sm"
              className="w-full @min-[32rem]/settings-row:w-56"
              aria-label={gt`Executable`}
              spellCheck={false}
              placeholder="lumo"
              value={typeof config.commandPath === "string" ? config.commandPath : ""}
              onChange={(event) => onChange({ ...config, commandPath: event.target.value })}
            />
          }
        />
      ) : null}
      {flags.map(({ flag, label, description }) => (
        <SettingsRow
          key={flag}
          title={label}
          description={description}
          managed={managedReason}
          control={
            <Switch
              aria-label={label}
              checked={args.includes(flag)}
              disabled={managedReason !== undefined}
              onCheckedChange={(checked) =>
                onChange({
                  ...config,
                  commandArgs: checked ? [flag, ...args] : args.filter((arg) => arg !== flag),
                })
              }
            />
          }
        />
      ))}
    </>
  );
}
