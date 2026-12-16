import { T } from "gt-react";
import { cn } from "~/lib/utils";

import { CommandBlock } from "./CommandBlock";

export function InstallT3Commands({
  command,
  className,
}: {
  readonly command: string;
  readonly className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <CommandBlock command="git clone https://github.com/just-a-dev20/nolu-ai.git" />
      <CommandBlock command="cd nolu-ai" />
      <CommandBlock command="pnpm install --frozen-lockfile" />
      <CommandBlock command="pnpm run build:desktop" />
      <p className="text-xs text-muted-foreground">
        <T>Then</T>
      </p>
      <CommandBlock command={`node apps/server/dist/bin.mjs ${command}`} />
    </div>
  );
}
