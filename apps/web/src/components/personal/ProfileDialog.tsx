import { useState } from "react";
import { T, useGT } from "gt-react";
import type { PersonalThreadProfile } from "@t3tools/contracts";

import { Checkbox } from "../ui/checkbox";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

export function ProfileDialog(props: {
  initial: PersonalThreadProfile;
  name?: string;
  busy: boolean;
  onClose: () => void;
  onSave: (name: string, profile: PersonalThreadProfile) => void;
}) {
  const gt = useGT();
  const dot = props.initial.kind === "dot";
  const [name, setName] = useState(props.name ?? "");
  const [instructions, setInstructions] = useState(props.initial.instructions);
  const [memory, setMemory] = useState(props.initial.memory);
  const [allowMemoryUpdates, setAllowMemoryUpdates] = useState(
    props.initial.allowMemoryUpdates === true,
  );
  const creating = props.name === undefined;
  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && !props.busy) props.onClose();
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {creating ? gt`New Dot` : dot ? gt`Dot profile` : gt`Chat preferences`}
          </DialogTitle>
          <DialogDescription>
            <T>
              These notes go to the selected model with each new turn in this conversation. Leave
              out passwords and keys.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {dot && (
            <label className="grid gap-1.5 text-sm">
              <T>Name</T>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </label>
          )}
          <label className="grid gap-1.5 text-sm">
            {dot ? gt`Responsibilities` : gt`Instructions`}
            <Textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={
                dot
                  ? gt`Track open tasks and flag anything that needs my decision.`
                  : gt`How should replies be written?`
              }
              maxLength={4000}
              rows={4}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <T>Memory</T>
            <Textarea
              value={memory}
              onChange={(e) => setMemory(e.target.value)}
              placeholder={gt`Facts, preferences and context to keep in mind`}
              maxLength={4000}
              rows={3}
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={allowMemoryUpdates} onCheckedChange={setAllowMemoryUpdates} />
            <T>Allow the assistant to add notes to this conversation’s memory.</T>
          </label>
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={props.busy} onClick={props.onClose}>
            <T>Cancel</T>
          </Button>
          <Button
            disabled={props.busy || (dot && (!name.trim() || !instructions.trim()))}
            onClick={() =>
              props.onSave(name.trim(), {
                kind: props.initial.kind,
                instructions: instructions.trim(),
                memory: memory.trim(),
                allowMemoryUpdates,
              })
            }
          >
            {creating ? gt`Create Dot` : gt`Save`}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
