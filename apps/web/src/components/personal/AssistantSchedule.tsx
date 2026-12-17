import { useAtomValue } from "@effect/atom-react";
import {
  ASSISTANT_CHECK_IN_PROMPT_MAX_LENGTH,
  buildAssistantCheckInInput,
  canScheduleAssistantCheckIn,
  DEFAULT_ASSISTANT_CHECK_IN_CRON,
  DEFAULT_ASSISTANT_CHECK_IN_TIME,
  type AssistantCheckInFrequency,
} from "@t3tools/client-runtime/personal-threads";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useState } from "react";
import { T, useGT, useMessages, Var } from "gt-react";
import { CalendarPlusIcon } from "lucide-react";

import { useEnvironment } from "~/state/environments";
import { useEnvironmentQuery } from "~/state/query";
import { serverEnvironment } from "~/state/server";
import { useAtomCommand } from "~/state/use-atom-command";
import { ThreadAutomationsPanel } from "../chat/ThreadAutomationsPanel";
import { browserTimeZone, ScheduleTimeZoneInput } from "../ScheduleTimeZoneInput";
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
  // Older servers reject cron and ignore a schedule's own zone, so they keep server time.
  const offersCron =
    useEnvironment(environmentId)?.serverConfig?.environment.capabilities.scheduledTaskCron ===
    true;
  const create = useAtomCommand(serverEnvironment.upsertScheduledTask);
  const [prompt, setPrompt] = useState("");
  const [time, setTime] = useState(DEFAULT_ASSISTANT_CHECK_IN_TIME);
  const [frequency, setFrequency] = useState<AssistantCheckInFrequency>("daily");
  const [expression, setExpression] = useState(DEFAULT_ASSISTANT_CHECK_IN_CRON);
  const [timeZone, setTimeZone] = useState(browserTimeZone);
  const [saving, setSaving] = useState(false);
  const custom = offersCron && frequency === "custom";
  const effectiveFrequency: AssistantCheckInFrequency = custom
    ? "custom"
    : frequency === "weekdays"
      ? "weekdays"
      : "daily";
  const valid = canScheduleAssistantCheckIn({
    prompt,
    frequency: effectiveFrequency,
    timeOfDay: time,
    expression,
    timeZone,
    requireValidTimeZone: offersCron,
  });
  const submit = async () => {
    if (saving || !valid) return;
    setSaving(true);
    // Assistants catch up a check-in the server missed while it was off.
    const result = await create({
      environmentId,
      input: buildAssistantCheckInInput({
        thread,
        prompt,
        timeOfDay: time,
        frequency: effectiveFrequency,
        expression,
        ...(offersCron ? { timeZone, catchUp: true } : {}),
        creationSource: "web",
      }),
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
            maxLength={ASSISTANT_CHECK_IN_PROMPT_MAX_LENGTH}
            aria-label={gt`Task`}
            placeholder={gt`What should this assistant check or prepare?`}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={frequency}
              onValueChange={(value) => {
                if (value === "daily" || value === "weekdays" || value === "custom") {
                  setFrequency(value);
                }
              }}
            >
              <SelectTrigger aria-label={gt`Repeat`}>
                <SelectValue>
                  {frequency === "daily"
                    ? gt`Daily`
                    : frequency === "weekdays"
                      ? gt`Weekdays`
                      : gt`Custom (cron)`}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value="daily">
                  <T>Daily</T>
                </SelectItem>
                <SelectItem value="weekdays">
                  <T>Weekdays</T>
                </SelectItem>
                {offersCron ? (
                  <SelectItem value="custom">
                    <T>Custom (cron)</T>
                  </SelectItem>
                ) : null}
              </SelectPopup>
            </Select>
            {custom ? (
              <div className="w-44">
                <Input
                  nativeInput
                  font="mono"
                  spellCheck={false}
                  aria-label={gt`Cron expression`}
                  value={expression}
                  onChange={(e) => setExpression(e.target.value)}
                />
              </div>
            ) : (
              <div className="w-32">
                <Input
                  nativeInput
                  type="time"
                  aria-label={gt`Time`}
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </div>
            )}
            {offersCron ? (
              <ScheduleTimeZoneInput
                value={timeZone}
                ariaLabel={gt`Time zone`}
                onChange={setTimeZone}
              />
            ) : (
              <span className="text-sm text-muted-foreground">
                {tasks.data?.timeZone ?? gt`Server time`}
              </span>
            )}
          </div>
          {custom ? (
            <p className="text-xs text-muted-foreground">
              <T>Minute, hour, day of month, month, weekday. For example, 0 9 * * 1-5.</T>
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            <T>Cancel</T>
          </Button>
          <Button disabled={saving || !valid} onClick={() => void submit()}>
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
