import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  buildAssistantCheckInInput,
  canScheduleAssistantCheckIn,
  DEFAULT_ASSISTANT_CHECK_IN_TIME,
  deviceTimeZone,
} from "@t3tools/client-runtime/personal-threads";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { AsyncResult } from "effect/reactivity";
import { msg } from "gt-i18n";
import { useState } from "react";
import { useNavigation, useRoute } from "nitro-ui-navigation";
import type { StackNavigationProp } from "nitro-ui-navigation";
import { Text, View } from "nitro-ui-renderer";

import { useLocale, useMessages } from "../../i18n/messages.ts";
import { openAppLink } from "../../navigation/rootNavigation.ts";
import type { DetailRoutes } from "../../routes.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { serverEnvironment } from "../../state/server.ts";
import { environmentThreadShells } from "../../state/threads.ts";
import { Button } from "../../ui/Button.tsx";
import { GroupedSection } from "../../ui/Grouped.tsx";
import { NavigationBar } from "../../ui/NavigationBar.tsx";
import { SegmentedControl } from "../../ui/SegmentedControl.tsx";
import { useTheme } from "../../ui/theme.ts";
import { showAlert } from "../../ui/uikit.ts";
import { FieldRow, Note, SettingsPage, Switch } from "../settings/controls.tsx";
import { describeSchedule } from "../settings/scheduledTaskForm.ts";

type Navigation = StackNavigationProp<DetailRoutes>;

export function AssistantScheduleScreen() {
  const m = useMessages();
  const locale = useLocale();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const { environmentId, threadId } = useRoute().params as DetailRoutes["AssistantSchedule"];
  const thread = useAtomValue(
    environmentThreadShells.quietThreadShellAtom(scopeThreadRef(environmentId, threadId)),
  );
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const offersCron = serverConfig?.environment.capabilities.scheduledTaskCron === true;
  const allowed = useAtomValue(serverEnvironment.upsertScheduledTask.permissionAtom(environmentId));
  const tasksResult = useAtomValue(
    serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
  );
  const tasksData = AsyncResult.getOrElse(tasksResult, () => null);
  const existingTasks = (tasksData?.tasks ?? []).filter((task) => task.threadId === threadId);

  const [formKey, setFormKey] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [frequency, setFrequency] = useState<"daily" | "weekdays">("daily");
  const [timeOfDay, setTimeOfDay] = useState(DEFAULT_ASSISTANT_CHECK_IN_TIME);
  const [saving, setSaving] = useState(false);

  const valid = canScheduleAssistantCheckIn({ prompt, frequency, timeOfDay });

  const handleSchedule = async () => {
    if (!thread || !allowed || !valid || saving) return;
    setSaving(true);
    const zone = offersCron ? deviceTimeZone() : undefined;
    const result = await runAtomCommand(
      appAtomRegistry,
      serverEnvironment.upsertScheduledTask,
      {
        environmentId,
        input: buildAssistantCheckInInput({
          thread,
          prompt,
          timeOfDay,
          frequency,
          ...(offersCron ? { ...(zone ? { timeZone: zone } : {}), catchUp: true } : {}),
          creationSource: "mobile",
        }),
      },
      { label: serverEnvironment.upsertScheduledTask.label, reportFailure: false },
    );
    setSaving(false);
    if (result._tag === "Success") {
      setPrompt("");
      setFormKey((count) => count + 1);
    } else if (!isAtomCommandInterrupted(result)) {
      void showAlert(
        m(msg("Could not schedule check-in")),
        String(squashAtomCommandFailure(result)),
      );
    }
  };

  return (
    <View layout={{ flex: 1 }}>
      <NavigationBar title={{ text: m(msg("Schedule a check-in")) }} />
      <SettingsPage>
        {thread ? (
          <Note>
            {m(
              msg`Each run continues in ${{ name: thread.title }} with its current model and permissions. The server must be running.`,
            )}
          </Note>
        ) : null}

        <GroupedSection title={m(msg("Task"))}>
          <FieldRow
            key={formKey}
            multiline
            placeholder={m(msg("What should this assistant check or prepare?"))}
            defaultValue=""
            onChange={setPrompt}
          />
        </GroupedSection>

        <GroupedSection title={m(msg("Repeat"))}>
          <View layout={{ paddingLeft: 14, paddingRight: 14, paddingTop: 10, paddingBottom: 10 }}>
            <SegmentedControl
              options={[
                { value: "daily" as const, label: m(msg("Daily")) },
                { value: "weekdays" as const, label: m(msg("Weekdays")) },
              ]}
              selected={frequency}
              onSelect={setFrequency}
            />
          </View>
          <FieldRow
            placeholder="09:00"
            defaultValue={DEFAULT_ASSISTANT_CHECK_IN_TIME}
            onChange={setTimeOfDay}
          />
        </GroupedSection>

        <Button
          tone="primary"
          fullWidth
          label={m(msg("Schedule"))}
          disabled={!thread || !allowed || !valid || saving}
          onPress={() => void handleSchedule()}
        />

        {existingTasks.length > 0 ? (
          <GroupedSection title={m(msg("Automations"))}>
            {existingTasks.map((task) => (
              <View
                key={task.id}
                layout={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingLeft: 18,
                  paddingRight: 18,
                  paddingTop: 12,
                  paddingBottom: 12,
                }}
              >
                <View layout={{ flex: 1, gap: 2 }}>
                  <Text fontSize={15} fontWeight="medium" color={theme.foreground}>
                    {task.title}
                  </Text>
                  <Text fontSize={13} color={theme.muted}>
                    {describeSchedule(task, tasksData?.timeZone, m, locale)}
                  </Text>
                </View>
                <Switch
                  disabled={!allowed}
                  value={task.enabled}
                  onChange={(enabled) => {
                    void runAtomCommand(
                      appAtomRegistry,
                      serverEnvironment.setScheduledTaskEnabled,
                      { environmentId, input: { id: task.id, enabled } },
                      {
                        label: serverEnvironment.setScheduledTaskEnabled.label,
                        reportFailure: false,
                      },
                    );
                  }}
                />
              </View>
            ))}
          </GroupedSection>
        ) : null}

        <Button
          tone="text"
          label={m(msg("Manage scheduled tasks"))}
          onPress={() => {
            navigation.goBack();
            openAppLink({ kind: "settings", screen: { name: "ScheduledTasks" } });
          }}
        />
      </SettingsPage>
    </View>
  );
}
