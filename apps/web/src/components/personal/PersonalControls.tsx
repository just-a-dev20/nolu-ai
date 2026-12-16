import { useState } from "react";
import { useGT } from "gt-react";
import { Settings2Icon } from "lucide-react";
import type { ScopedThreadRef } from "@t3tools/contracts";

import { useQuietThreadProjection } from "~/state/entities";
import { threadEnvironment } from "~/state/threads";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import { Button } from "../ui/button";
import { ProfileDialog } from "./ProfileDialog";

export function PersonalControls({ threadRef }: { threadRef: ScopedThreadRef }) {
  const gt = useGT();
  const thread = useQuietThreadProjection(threadRef)?.projection.thread;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const update = useOrchestrationCommand(threadEnvironment.updateMetadata);
  if (!thread?.personal) return null;
  const label = thread.personal.kind === "dot" ? gt`Assistant profile` : gt`Chat preferences`;
  return (
    <>
      <Button
        variant="ghost-muted"
        size="icon-sm"
        aria-label={label}
        title={label}
        onClick={() => setEditing(true)}
      >
        <Settings2Icon />
      </Button>
      {editing && (
        <ProfileDialog
          initial={thread.personal}
          name={thread.title}
          busy={busy}
          onClose={() => setEditing(false)}
          onSave={async (name, personal) => {
            setBusy(true);
            const result = await update({
              environmentId: threadRef.environmentId,
              input: {
                threadId: thread.id,
                personal,
                ...(personal.kind === "dot" && name !== thread.title ? { title: name } : {}),
              },
            });
            setBusy(false);
            if (result._tag === "Success") setEditing(false);
          }}
        />
      )}
    </>
  );
}
