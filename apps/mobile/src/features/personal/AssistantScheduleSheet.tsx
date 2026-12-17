import { useAtomValue } from "@effect/atom-react";
import { useNavigation, type StaticScreenProps } from "@react-navigation/native";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  ASSISTANT_CHECK_IN_PROMPT_MAX_LENGTH,
  buildAssistantCheckInInput,
  canScheduleAssistantCheckIn,
  DEFAULT_ASSISTANT_CHECK_IN_TIME,
  deviceTimeZone,
} from "@t3tools/client-runtime/personal-threads";
import {
  scheduleOwnTimeZone,
  scheduleTimeZoneLabel,
} from "@t3tools/client-runtime/scheduled-task-time-zone";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ScheduledTask, ThreadId } from "@t3tools/contracts";
import { T, useGT, useMessages, Var } from "gt-react-native";
import { useState } from "react";
import { TextInput as RNTextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import * as Dialog from "../../components/ui/Dialog";
import { ListSection } from "../../components/ui/ListSection";
import { ScreenScrollView as ScrollView } from "../../components/ui/ScreenScrollView";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { ThemedSwitch } from "../../components/ui/ThemedSwitch";
import { useEnvironmentServerConfig, useQuietThreadShell } from "../../state/entities";
import { useEnvironmentQuery } from "../../state/query";
import { serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { openSettings } from "../settings/settings-navigation";
import { formatScheduledTaskInterval } from "../settings/scheduledTaskPresentation";

export type AssistantScheduleRouteParams = {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
};

export function AssistantScheduleRouteScreen({
  route,
}: StaticScreenProps<AssistantScheduleRouteParams>) {
  const { environmentId, threadId } = route.params;
  const gt = useGT();
  const m = useMessages();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const thread = useQuietThreadShell(scopeThreadRef(environmentId, threadId));
  const serverConfig = useEnvironmentServerConfig(environmentId);
  const offersCron = serverConfig?.environment.capabilities.scheduledTaskCron === true;
  const allowed = useAtomValue(serverEnvironment.upsertScheduledTask.permissionAtom(environmentId));
  const createTask = useAtomCommand(serverEnvironment.upsertScheduledTask, {
    reportFailure: false,
  });
  const toggleTask = useAtomCommand(serverEnvironment.setScheduledTaskEnabled, {
    reportFailure: false,
  });
  const tasksQuery = useEnvironmentQuery(
    serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
  );
  const existingTasks = (tasksQuery.data?.tasks ?? []).filter((task) => task.threadId === threadId);

  const [prompt, setPrompt] = useState("");
  const [frequency, setFrequency] = useState<"daily" | "weekdays">("daily");
  const [timeOfDay, setTimeOfDay] = useState(DEFAULT_ASSISTANT_CHECK_IN_TIME);
  const [saving, setSaving] = useState(false);

  const valid = canScheduleAssistantCheckIn({ prompt, frequency, timeOfDay });

  const handleSchedule = async () => {
    if (!thread || !allowed || !valid || saving) return;
    setSaving(true);
    const zone = offersCron ? deviceTimeZone() : undefined;
    const result = await createTask({
      environmentId,
      input: buildAssistantCheckInInput({
        thread,
        prompt,
        timeOfDay,
        frequency,
        ...(offersCron ? { ...(zone ? { timeZone: zone } : {}), catchUp: true } : {}),
        creationSource: "mobile",
      }),
    });
    setSaving(false);
    if (result._tag === "Success") {
      setPrompt("");
    } else if (!isAtomCommandInterrupted(result)) {
      Dialog.alert(gt`Could not schedule check-in`, String(squashAtomCommandFailure(result)));
    }
  };

  const describeTask = (task: ScheduledTask) => {
    const zone = scheduleTimeZoneLabel(
      scheduleOwnTimeZone(task.schedule) ?? tasksQuery.data?.timeZone,
      task.nextRunAt,
    );
    const suffix = zone ? ` ${zone}` : "";
    switch (task.schedule.type) {
      case "fixed_time":
        return task.schedule.weekdays?.length
          ? `${gt`Weekdays`} · ${task.schedule.timeOfDay}${suffix}`
          : `${gt`Daily`} · ${task.schedule.timeOfDay}${suffix}`;
      case "cron":
        return `${gt`Cron`} ${task.schedule.expression}${suffix}`;
      case "interval":
        return formatScheduledTaskInterval(task.schedule.everyMs, m);
      case "once":
        return gt`Once`;
      case "webhook":
        return gt`On webhook`;
    }
  };

  return (
    <View className="flex-1 bg-screen">
      <AppBar sheet title={gt`Schedule a check-in`} onBack={() => navigation.goBack()} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        className="flex-1"
        contentContainerClassName="gap-5 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 18) + 18 }}
      >
        {thread ? (
          <Text className="text-sm text-foreground-muted">
            <T>
              Each run continues in <Var>{thread.title}</Var> with its current model and
              permissions. The server must be running.
            </T>
          </Text>
        ) : null}

        <ListSection>
          <View className="gap-2 px-4 py-3">
            <Text className="text-sm text-foreground-muted">
              <T>Task</T>
            </Text>
            <RNTextInput
              accessibilityLabel={gt`Task`}
              value={prompt}
              onChangeText={setPrompt}
              maxLength={ASSISTANT_CHECK_IN_PROMPT_MAX_LENGTH}
              multiline
              textAlignVertical="top"
              placeholder={gt`What should this assistant check or prepare?`}
              placeholderTextColorClassName="accent-foreground-muted"
              className="min-h-24 text-base text-foreground"
            />
          </View>

          <View className="gap-2 border-t border-border-subtle px-4 py-3">
            <Text className="text-sm text-foreground-muted">
              <T>Repeat</T>
            </Text>
            <SegmentedControl
              options={[
                { value: "daily" as const, label: gt`Daily` },
                { value: "weekdays" as const, label: gt`Weekdays` },
              ]}
              selected={frequency}
              onSelect={setFrequency}
            />
          </View>

          <View className="gap-2 border-t border-border-subtle px-4 py-3">
            <Text className="text-sm text-foreground-muted">
              <T>Time (HH:MM)</T>
            </Text>
            <RNTextInput
              accessibilityLabel={gt`Time`}
              value={timeOfDay}
              onChangeText={setTimeOfDay}
              placeholder="09:00"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
              placeholderTextColorClassName="accent-foreground-muted"
              className="text-base text-foreground"
            />
          </View>
        </ListSection>

        <Button
          tone="primary"
          fullWidth
          label={gt`Schedule`}
          loading={saving}
          disabled={!thread || !allowed || !valid}
          onPress={() => void handleSchedule()}
        />

        {existingTasks.length > 0 ? (
          <ListSection title={gt`Automations`}>
            {existingTasks.map((task, index) => (
              <View
                key={task.id}
                className={
                  index > 0
                    ? "flex-row items-center justify-between gap-3 border-t border-border-subtle px-4 py-3"
                    : "flex-row items-center justify-between gap-3 px-4 py-3"
                }
              >
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text numberOfLines={1} className="font-t3-medium text-sm text-foreground">
                    {task.title}
                  </Text>
                  <Text numberOfLines={1} className="text-xs text-foreground-muted">
                    {describeTask(task)}
                  </Text>
                </View>
                <ThemedSwitch
                  accessibilityLabel={task.title}
                  disabled={!allowed}
                  value={task.enabled}
                  onValueChange={(enabled) => {
                    void toggleTask({ environmentId, input: { id: task.id, enabled } });
                  }}
                />
              </View>
            ))}
          </ListSection>
        ) : null}

        <Button
          tone="text"
          label={gt`Manage scheduled tasks`}
          onPress={() => {
            navigation.goBack();
            openSettings(navigation, "SettingsScheduledTasks");
          }}
        />
      </ScrollView>
    </View>
  );
}
