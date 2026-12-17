import { useState } from "react";
import { T, useGT } from "gt-react";
import {
  canSavePersonalProfile,
  PERSONAL_NAME_MAX_LENGTH,
  PERSONAL_PROFILE_TEXT_MAX_LENGTH,
  personalProfileDraft,
  personalProfileFromDraft,
} from "@t3tools/client-runtime/personal-threads";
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
  const assistant = props.initial.kind === "dot";
  const initialDraft = personalProfileDraft(props.initial, props.name ?? "");
  const [name, setName] = useState(initialDraft.name);
  const [instructions, setInstructions] = useState(initialDraft.instructions);
  const [memory, setMemory] = useState(initialDraft.memory);
  const [allowMemoryUpdates, setAllowMemoryUpdates] = useState(initialDraft.allowMemoryUpdates);
  const draft = { name, instructions, memory, allowMemoryUpdates };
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
            {creating
              ? gt`New assistant`
              : assistant
                ? gt`Assistant profile`
                : gt`Chat preferences`}
          </DialogTitle>
          <DialogDescription>
            <T>
              These notes go to the selected model with each new turn in this conversation. Leave
              out passwords and keys.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {assistant && (
            <label className="grid gap-1.5 text-sm">
              <T>Name</T>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={PERSONAL_NAME_MAX_LENGTH}
              />
            </label>
          )}
          <label className="grid gap-1.5 text-sm">
            {assistant ? gt`Responsibilities` : gt`Instructions`}
            <Textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={
                assistant
                  ? gt`Track open tasks and flag anything that needs my decision.`
                  : gt`How should replies be written?`
              }
              maxLength={PERSONAL_PROFILE_TEXT_MAX_LENGTH}
              rows={4}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <T>Memory</T>
            <Textarea
              value={memory}
              onChange={(e) => setMemory(e.target.value)}
              placeholder={gt`Facts, preferences and context to keep in mind`}
              maxLength={PERSONAL_PROFILE_TEXT_MAX_LENGTH}
              rows={3}
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={allowMemoryUpdates} onCheckedChange={setAllowMemoryUpdates} />
            <T>Let the assistant keep this conversation’s memory up to date on its own.</T>
          </label>
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={props.busy} onClick={props.onClose}>
            <T>Cancel</T>
          </Button>
          <Button
            disabled={props.busy || !canSavePersonalProfile(props.initial.kind, draft)}
            onClick={() => {
              const saved = personalProfileFromDraft(props.initial.kind, draft);
              props.onSave(saved.name, saved.profile);
            }}
          >
            {creating ? gt`Create assistant` : gt`Save`}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
