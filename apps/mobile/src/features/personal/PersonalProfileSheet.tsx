import { useAtomValue } from "@effect/atom-react";
import { useNavigation, type StaticScreenProps } from "@react-navigation/native";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  canSavePersonalProfile,
  initialPersonalProfile,
  PERSONAL_NAME_MAX_LENGTH,
  PERSONAL_PROFILE_TEXT_MAX_LENGTH,
  personalProfileDraft,
  personalProfileFromDraft,
  personalProfileUpdate,
  resolvePersonalModelSelection,
  type PersonalKind,
} from "@t3tools/client-runtime/personal-threads";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  AuthOrchestrationOperateScope,
  ThreadId,
  type EnvironmentId,
  type PersonalThreadProfile,
} from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { Atom } from "effect/reactivity";
import { T, useGT } from "gt-react-native";
import { useState } from "react";
import { TextInput as RNTextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import * as Dialog from "../../components/ui/Dialog";
import { ListSection } from "../../components/ui/ListSection";
import { ScreenScrollView as ScrollView } from "../../components/ui/ScreenScrollView";
import { ThemedSwitch } from "../../components/ui/ThemedSwitch";
import { uuidv4 } from "../../lib/uuid";
import { useEnvironmentServerConfig, useQuietThreadShell } from "../../state/entities";
import { projectEnvironment } from "../../state/projects";
import { useEnvironmentScope } from "../../state/session";
import { environmentThreadDetails, threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useSelectWorkspaceDetail } from "../layout/workspace/useSelectWorkspaceDetail";
import { scheduledTaskDefaultModel } from "../settings/scheduledTaskDraft";

export type PersonalProfileRouteParams = {
  readonly mode: "create" | "edit";
  readonly kind: PersonalKind;
  readonly environmentId: EnvironmentId;
  readonly threadId?: ThreadId;
};

const EMPTY_THREAD_ATOM = Atom.make(null);

export function PersonalProfileRouteScreen({
  route,
}: StaticScreenProps<PersonalProfileRouteParams>) {
  const { mode, kind, environmentId, threadId } = route.params;
  const gt = useGT();
  const navigation = useNavigation();
  const ref = threadId ? scopeThreadRef(environmentId, threadId) : null;
  const threadDetail = useAtomValue(
    ref ? environmentThreadDetails.threadAtom(ref) : EMPTY_THREAD_ATOM,
  );
  const shell = useQuietThreadShell(ref);
  const creating = mode === "create";
  const loadedProfile: PersonalThreadProfile | null = creating
    ? initialPersonalProfile(kind)
    : (threadDetail?.projection.thread.personal ?? null);
  const loadedName = creating ? "" : (threadDetail?.projection.thread.title ?? shell?.title ?? "");

  if (!creating && !loadedProfile) {
    return (
      <View className="flex-1 bg-screen">
        <AppBar
          sheet
          title={kind === "dot" ? gt`Assistant profile` : gt`Chat preferences`}
          onBack={() => navigation.goBack()}
        />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-sm text-foreground-muted">
            <T>Loading profile…</T>
          </Text>
        </View>
      </View>
    );
  }

  return (
    <PersonalProfileForm
      key={`${mode}:${environmentId}:${threadId ?? "new"}`}
      mode={mode}
      kind={loadedProfile?.kind ?? kind}
      environmentId={environmentId}
      threadId={threadId}
      initialName={loadedName}
      initialProfile={loadedProfile ?? initialPersonalProfile(kind)}
    />
  );
}

function PersonalProfileForm(props: {
  readonly mode: "create" | "edit";
  readonly kind: PersonalKind;
  readonly environmentId: EnvironmentId;
  readonly threadId?: ThreadId | undefined;
  readonly initialName: string;
  readonly initialProfile: PersonalThreadProfile;
}) {
  const gt = useGT();
  const navigation = useNavigation();
  const selectDetail = useSelectWorkspaceDetail();
  const insets = useSafeAreaInsets();
  const creating = props.mode === "create";
  const assistant = props.kind === "dot";
  const serverConfig = useEnvironmentServerConfig(props.environmentId);
  const permitted = useEnvironmentScope(props.environmentId, AuthOrchestrationOperateScope);
  const openScratch = useAtomCommand(projectEnvironment.openScratch, { reportFailure: false });
  const createPersonal = useAtomCommand(threadEnvironment.createPersonal, { reportFailure: false });
  const updateMetadata = useAtomCommand(threadEnvironment.updateMetadata, { reportFailure: false });

  const initialDraft = personalProfileDraft(props.initialProfile, props.initialName);
  const [name, setName] = useState(initialDraft.name);
  const [instructions, setInstructions] = useState(initialDraft.instructions);
  const [memory, setMemory] = useState(initialDraft.memory);
  const [allowMemoryUpdates, setAllowMemoryUpdates] = useState(initialDraft.allowMemoryUpdates);
  const [saving, setSaving] = useState(false);

  const draft = { name, instructions, memory, allowMemoryUpdates };
  const valid = canSavePersonalProfile(props.kind, draft);
  const title = creating
    ? gt`New assistant`
    : assistant
      ? gt`Assistant profile`
      : gt`Chat preferences`;

  const handleSave = async () => {
    if (!permitted || !valid || saving) return;
    setSaving(true);
    const saved = personalProfileFromDraft(props.kind, draft);

    if (creating) {
      if (!serverConfig) {
        setSaving(false);
        return;
      }
      const scratch = await openScratch({ environmentId: props.environmentId, input: {} });
      if (scratch._tag !== "Success") {
        setSaving(false);
        if (!isAtomCommandInterrupted(scratch)) {
          Dialog.alert(gt`Could not create assistant`, String(squashAtomCommandFailure(scratch)));
        }
        return;
      }
      const project = scratch.value;
      const settings = serverConfig.settings;
      const modelSelection = resolvePersonalModelSelection({
        settings,
        projectId: project.id,
        configured: resolveProjectSettings(settings, project.id, project).settings
          .defaultModelSelection,
        available: () => scheduledTaskDefaultModel(serverConfig, project),
      });
      if (!modelSelection) {
        setSaving(false);
        Dialog.alert(
          gt`Set up a provider first`,
          gt`Enable a provider in Settings before creating an assistant.`,
        );
        return;
      }
      const result = await createPersonal({
        environmentId: props.environmentId,
        input: {
          threadId: ThreadId.make(uuidv4()),
          projectId: project.id,
          title: saved.name || gt`New assistant`,
          personal: saved.profile,
          modelSelection,
        },
      });
      setSaving(false);
      if (result._tag === "Success") {
        navigation.goBack();
        selectDetail({
          name: "Thread",
          params: {
            environmentId: String(props.environmentId),
            threadId: String(result.value.threadId),
          },
        });
      } else if (!isAtomCommandInterrupted(result)) {
        Dialog.alert(gt`Could not create assistant`, String(squashAtomCommandFailure(result)));
      }
      return;
    }

    if (!props.threadId) {
      setSaving(false);
      return;
    }
    const result = await updateMetadata({
      environmentId: props.environmentId,
      input: personalProfileUpdate(
        { id: props.threadId, title: props.initialName },
        saved.name,
        saved.profile,
      ),
    });
    setSaving(false);
    if (result._tag === "Success") {
      navigation.goBack();
    } else if (!isAtomCommandInterrupted(result)) {
      Dialog.alert(gt`Could not save profile`, String(squashAtomCommandFailure(result)));
    }
  };

  return (
    <View className="flex-1 bg-screen">
      <AppBar sheet title={title} onBack={() => navigation.goBack()} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        className="flex-1"
        contentContainerClassName="gap-5 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 18) + 18 }}
      >
        <Text className="text-sm text-foreground-muted">
          <T>
            These notes go to the selected model with each new turn in this conversation. Leave out
            passwords and keys.
          </T>
        </Text>

        <ListSection>
          {assistant ? (
            <View className="gap-2 px-4 py-3">
              <Text className="text-sm text-foreground-muted">
                <T>Name</T>
              </Text>
              <RNTextInput
                accessibilityLabel={gt`Name`}
                value={name}
                onChangeText={setName}
                maxLength={PERSONAL_NAME_MAX_LENGTH}
                placeholder={gt`Morning Brief`}
                placeholderTextColorClassName="accent-foreground-muted"
                className="text-base text-foreground"
              />
            </View>
          ) : null}

          <View
            className={
              assistant ? "gap-2 border-t border-border-subtle px-4 py-3" : "gap-2 px-4 py-3"
            }
          >
            <Text className="text-sm text-foreground-muted">
              {assistant ? gt`Responsibilities` : gt`Instructions`}
            </Text>
            <RNTextInput
              accessibilityLabel={assistant ? gt`Responsibilities` : gt`Instructions`}
              value={instructions}
              onChangeText={setInstructions}
              maxLength={PERSONAL_PROFILE_TEXT_MAX_LENGTH}
              multiline
              textAlignVertical="top"
              placeholder={
                assistant
                  ? gt`Track open tasks and flag anything that needs my decision.`
                  : gt`How should replies be written?`
              }
              placeholderTextColorClassName="accent-foreground-muted"
              className="min-h-24 text-base text-foreground"
            />
          </View>

          <View className="gap-2 border-t border-border-subtle px-4 py-3">
            <Text className="text-sm text-foreground-muted">
              <T>Memory</T>
            </Text>
            <RNTextInput
              accessibilityLabel={gt`Memory`}
              value={memory}
              onChangeText={setMemory}
              maxLength={PERSONAL_PROFILE_TEXT_MAX_LENGTH}
              multiline
              textAlignVertical="top"
              placeholder={gt`Facts, preferences and context to keep in mind`}
              placeholderTextColorClassName="accent-foreground-muted"
              className="min-h-20 text-base text-foreground"
            />
          </View>

          <View className="flex-row items-center justify-between gap-3 border-t border-border-subtle px-4 py-3">
            <Text className="flex-1 text-sm text-foreground">
              <T>Let the assistant keep this conversation’s memory up to date on its own.</T>
            </Text>
            <ThemedSwitch
              accessibilityLabel={gt`Let the assistant keep this conversation’s memory up to date on its own.`}
              value={allowMemoryUpdates}
              onValueChange={setAllowMemoryUpdates}
            />
          </View>
        </ListSection>

        <Button
          tone="primary"
          fullWidth
          label={creating ? gt`Create assistant` : gt`Save`}
          loading={saving}
          disabled={!permitted || !valid}
          onPress={() => void handleSave()}
        />
      </ScrollView>
    </View>
  );
}
