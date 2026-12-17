import { useState } from "react";
import { T, useGT, Var } from "gt-react";
import { AuthSettingsWriteScope } from "@t3tools/contracts";

import { useUpdateEnvironmentSettings } from "~/hooks/useSettings";
import type { EnvironmentPresentation } from "~/state/environments";
import { useEnvironmentScope } from "~/state/session";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Textarea } from "../ui/textarea";

const SHARED_MEMORY_MAX_LENGTH = 8000;

export function SharedMemoryDialog({
  environment,
  onClose,
}: {
  readonly environment: EnvironmentPresentation;
  readonly onClose: () => void;
}) {
  const gt = useGT();
  const { environmentId, serverConfig } = environment;
  const canEdit = useEnvironmentScope(environmentId, AuthSettingsWriteScope);
  const updateSettings = useUpdateEnvironmentSettings(environmentId);
  const initialMemory = serverConfig?.settings.personalMemory ?? "";
  const initialAllowUpdates = serverConfig?.settings.allowSharedMemoryUpdates === true;
  const [memory, setMemory] = useState(initialMemory);
  const [allowUpdates, setAllowUpdates] = useState(initialAllowUpdates);
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    if (!canEdit || saving) return;
    setSaving(true);
    updateSettings(
      {
        personalMemory: memory.trim(),
        allowSharedMemoryUpdates: allowUpdates,
      },
      {
        onSaved: () => {
          setSaving(false);
          onClose();
        },
        onFailed: () => {
          setSaving(false);
        },
      },
    );
  };

  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Shared memory</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Stored on <Var>{environment.label}</Var> and shared across all chats, assistants, and
              paired devices connected to it. Leave out passwords and keys.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <label className="grid gap-1.5 text-sm">
            <T>Notes across conversations</T>
            <Textarea
              value={memory}
              onChange={(event) => setMemory(event.target.value)}
              disabled={!canEdit || saving}
              maxLength={SHARED_MEMORY_MAX_LENGTH}
              rows={6}
              placeholder={gt`Durable preferences, recurring facts, and context every chat and assistant on this server should know.`}
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={allowUpdates}
              disabled={!canEdit || saving}
              onCheckedChange={setAllowUpdates}
            />
            <T>
              Also update shared memory when an assistant saves or removes a note in a conversation
              with memory enabled.
            </T>
          </label>
        </DialogPanel>
        <DialogFooter>
          {canEdit && memory.trim().length > 0 ? (
            <div className="mr-auto">
              <Button variant="ghost" disabled={saving} onClick={() => setMemory("")}>
                <T>Clear</T>
              </Button>
            </div>
          ) : null}
          <Button variant="outline" disabled={saving} onClick={onClose}>
            <T>Cancel</T>
          </Button>
          <Button disabled={!canEdit || saving} onClick={handleSave}>
            {saving ? gt`Saving…` : gt`Save`}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
