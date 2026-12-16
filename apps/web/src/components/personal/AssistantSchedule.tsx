import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useState } from "react";
import { T, useGT, useMessages, Var } from "gt-react";
import { CalendarPlusIcon } from "lucide-react";

import { useEnvironmentQuery } from "~/state/query";
import { serverEnvironment } from "~/state/server";
import { useAtomCommand } from "~/state/use-atom-command";
import { ThreadAutomationsPanel } from "../chat/ThreadAutomationsPanel";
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
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";

export function AssistantSchedule({ thread }: { thread: EnvironmentThreadShell }) {
  const { environmentId } = thread;
  const allowed = useAtomValue(serverEnvironment.upsertScheduledTask.permissionAtom(environmentId));
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" disabled={!allowed} onClick={() => setOpen(true)}>
        <CalendarPlusIcon />
        <T>Schedule</T>
      </Button>
      {open && <ScheduleDialog thread={thread} onClose={() => setOpen(false)} />}
    </>
  );
}

function ScheduleDialog({
  thread,
  onClose,
}: {
  thread: EnvironmentThreadShell;
  onClose: () => void;
}) {
  const gt = useGT();
  const { environmentId } = thread;
  const tasks = useEnvironmentQuery(
    serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
    useMessages(),
  );
  const create = useAtomCommand(serverEnvironment.upsertScheduledTask);
  const [prompt, setPrompt] = useState("");
  const [time, setTime] = useState("09:00");
  const [frequency, setFrequency] = useState("daily");
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (saving || !prompt.trim() || !time) return;
    setSaving(true);
    const result = await create({
      environmentId,
      input: {
        title: prompt.trim().split("\n")[0]!.slice(0, 80).trim(),
        prompt: prompt.trim(),
        enabled: true,
        schedule: {
          type: "fixed_time",
          timeOfDay: time,
          ...(frequency === "weekdays" ? { weekdays: [1, 2, 3, 4, 5] } : {}),
        },
        projectId: thread.projectId,
        threadId: thread.id,
        threadMode: "continue",
        sendMode: "queue",
        workspaceStrategy: { type: "root" },
        modelSelection: thread.modelSelection,
        runtimeMode: thread.runtimeMode,
        interactionMode: thread.interactionMode,
        creationSource: "web",
      },
    });
    setSaving(false);
    if (result._tag === "Success") onClose();
  };
  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Schedule a check-in</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Each run continues in <Var>{thread.title}</Var> with its current model and
              permissions. The server must be running.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            maxLength={4000}
            aria-label={gt`Task`}
            placeholder={gt`What should this assistant check or prepare?`}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={frequency}
              onValueChange={(value) => {
                if (value) setFrequency(value);
              }}
            >
              <SelectTrigger aria-label={gt`Repeat`}>
                <SelectValue>{frequency === "daily" ? gt`Daily` : gt`Weekdays`}</SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value="daily">
                  <T>Daily</T>
                </SelectItem>
                <SelectItem value="weekdays">
                  <T>Weekdays</T>
                </SelectItem>
              </SelectPopup>
            </Select>
            <div className="w-32">
              <Input
                nativeInput
                type="time"
                aria-label={gt`Time`}
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
            <span className="text-sm text-muted-foreground">
              {tasks.data?.timeZone ?? gt`Server time`}
            </span>
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            <T>Cancel</T>
          </Button>
          <Button disabled={saving || !prompt.trim() || !time} onClick={() => void submit()}>
            <T>Schedule</T>
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export function AssistantActivity({ thread }: { thread: EnvironmentThreadShell }) {
  return <ThreadAutomationsPanel environmentId={thread.environmentId} threadId={thread.id} />;
}
