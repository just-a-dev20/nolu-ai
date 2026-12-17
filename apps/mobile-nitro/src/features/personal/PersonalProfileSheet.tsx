import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  canSavePersonalProfile,
  initialPersonalProfile,
  personalProfileDraft,
  personalProfileFromDraft,
  personalProfileUpdate,
  resolvePersonalModelSelection,
  type PersonalKind,
} from "@t3tools/client-runtime/personal-threads";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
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
import { msg } from "gt-i18n";
import { useState } from "react";
import { useNavigation, useRoute } from "nitro-ui-navigation";
import type { StackNavigationProp } from "nitro-ui-navigation";
import { View } from "nitro-ui-renderer";

import { useMessages } from "../../i18n/messages.ts";
import { selectSplitDetail, useSplitRole } from "../../navigation/splitView.ts";
import { randomUUID } from "../../platform/native.ts";
import type { DetailRoutes } from "../../routes.ts";
import { projectEnvironment } from "../../state/projects.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { serverEnvironment, useEnvironmentScope } from "../../state/server.ts";
import {
  environmentThreadDetails,
  environmentThreadShells,
  threadEnvironment,
} from "../../state/threads.ts";
import { Button } from "../../ui/Button.tsx";
import { GroupedSection } from "../../ui/Grouped.tsx";
import { NavigationBar } from "../../ui/NavigationBar.tsx";
import { showAlert } from "../../ui/uikit.ts";
import { FieldRow, Note, SettingsPage, ToggleRow } from "../settings/controls.tsx";
import { scheduledTaskDefaultModel } from "../settings/scheduledTaskDraft.ts";

type Navigation = StackNavigationProp<DetailRoutes>;

const EMPTY_THREAD_ATOM = Atom.make(null);
const EMPTY_SHELL_ATOM = Atom.make(null);

export function PersonalProfileScreen() {
  const m = useMessages();
  const { mode, kind, environmentId, threadId } = useRoute()
    .params as DetailRoutes["PersonalProfile"];
  const ref = threadId ? scopeThreadRef(environmentId, threadId) : null;
  const detail = useAtomValue(ref ? environmentThreadDetails.threadAtom(ref) : EMPTY_THREAD_ATOM);
  const shell = useAtomValue(
    ref ? environmentThreadShells.quietThreadShellAtom(ref) : EMPTY_SHELL_ATOM,
  );
  const creating = mode === "create";
  const loadedProfile: PersonalThreadProfile | null = creating
    ? initialPersonalProfile(kind)
    : (detail?.projection.thread.personal ?? null);
  const loadedName = creating ? "" : (detail?.projection.thread.title ?? shell?.title ?? "");

  if (!creating && !loadedProfile) {
    return (
      <View layout={{ flex: 1 }}>
        <NavigationBar
          title={{
            text: kind === "dot" ? m(msg("Assistant profile")) : m(msg("Chat preferences")),
          }}
        />
        <SettingsPage>
          <Note>{m(msg("Loading profile…"))}</Note>
        </SettingsPage>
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
  const m = useMessages();
  const navigation = useNavigation<Navigation>();
  const splitRole = useSplitRole();
  const creating = props.mode === "create";
  const assistant = props.kind === "dot";
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(props.environmentId));
  const permitted = useEnvironmentScope(props.environmentId, AuthOrchestrationOperateScope);

  const initialDraft = personalProfileDraft(props.initialProfile, props.initialName);
  const [name, setName] = useState(initialDraft.name);
  const [instructions, setInstructions] = useState(initialDraft.instructions);
  const [memory, setMemory] = useState(initialDraft.memory);
  const [allowMemoryUpdates, setAllowMemoryUpdates] = useState(initialDraft.allowMemoryUpdates);
  const [saving, setSaving] = useState(false);

  const draft = { name, instructions, memory, allowMemoryUpdates };
  const valid = canSavePersonalProfile(props.kind, draft);
  const title = creating
    ? m(msg("New assistant"))
    : assistant
      ? m(msg("Assistant profile"))
      : m(msg("Chat preferences"));

  const handleSave = async () => {
    if (!permitted || !valid || saving) return;
    setSaving(true);
    const saved = personalProfileFromDraft(props.kind, draft);

    if (creating) {
      if (!serverConfig) {
        setSaving(false);
        return;
      }
      const scratch = await runAtomCommand(
        appAtomRegistry,
        projectEnvironment.openScratch,
        { environmentId: props.environmentId, input: {} },
        { label: projectEnvironment.openScratch.label, reportFailure: false },
      );
      if (scratch._tag !== "Success") {
        setSaving(false);
        if (!isAtomCommandInterrupted(scratch)) {
          void showAlert(
            m(msg("Could not create assistant")),
            String(squashAtomCommandFailure(scratch)),
          );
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
        void showAlert(
          m(msg("Set up a provider first")),
          m(msg("Enable a provider in Settings before creating an assistant.")),
        );
        return;
      }
      const threadTitle = saved.name || m(msg("New assistant"));
      const result = await runAtomCommand(
        appAtomRegistry,
        threadEnvironment.createPersonal,
        {
          environmentId: props.environmentId,
          input: {
            threadId: ThreadId.make(randomUUID()),
            projectId: project.id,
            title: threadTitle,
            personal: saved.profile,
            modelSelection,
          },
        },
        { label: threadEnvironment.createPersonal.label, reportFailure: false },
      );
      setSaving(false);
      if (result._tag === "Success") {
        navigation.goBack();
        selectSplitDetail<DetailRoutes, "Thread">(navigation, splitRole, "Thread", {
          environmentId: props.environmentId,
          threadId: result.value.threadId,
          title: threadTitle,
          subtitle: serverConfig.environment.label,
        });
      } else if (!isAtomCommandInterrupted(result)) {
        void showAlert(
          m(msg("Could not create assistant")),
          String(squashAtomCommandFailure(result)),
        );
      }
      return;
    }

    if (!props.threadId) {
      setSaving(false);
      return;
    }
    const result = await runAtomCommand(
      appAtomRegistry,
      threadEnvironment.updateMetadata,
      {
        environmentId: props.environmentId,
        input: personalProfileUpdate(
          { id: props.threadId, title: props.initialName },
          saved.name,
          saved.profile,
        ),
      },
      { label: threadEnvironment.updateMetadata.label, reportFailure: false },
    );
    setSaving(false);
    if (result._tag === "Success") {
      navigation.goBack();
    } else if (!isAtomCommandInterrupted(result)) {
      void showAlert(m(msg("Could not save profile")), String(squashAtomCommandFailure(result)));
    }
  };

  return (
    <View layout={{ flex: 1 }}>
      <NavigationBar title={{ text: title }} />
      <SettingsPage>
        <Note>
          {m(
            msg(
              "These notes go to the selected model with each new turn in this conversation. Leave out passwords and keys.",
            ),
          )}
        </Note>

        {assistant ? (
          <GroupedSection title={m(msg("Name"))}>
            <FieldRow
              placeholder={m(msg("Morning Brief"))}
              defaultValue={initialDraft.name}
              onChange={setName}
            />
          </GroupedSection>
        ) : null}

        <GroupedSection title={assistant ? m(msg("Responsibilities")) : m(msg("Instructions"))}>
          <FieldRow
            multiline
            placeholder={
              assistant
                ? m(msg("Track open tasks and flag anything that needs my decision."))
                : m(msg("How should replies be written?"))
            }
            defaultValue={initialDraft.instructions}
            onChange={setInstructions}
          />
        </GroupedSection>

        <GroupedSection title={m(msg("Memory"))}>
          <FieldRow
            multiline
            placeholder={m(msg("Facts, preferences and context to keep in mind"))}
            defaultValue={initialDraft.memory}
            onChange={setMemory}
          />
          <ToggleRow
            title={m(
              msg("Let the assistant keep this conversation’s memory up to date on its own."),
            )}
            value={allowMemoryUpdates}
            onChange={setAllowMemoryUpdates}
          />
        </GroupedSection>

        <Button
          tone="primary"
          fullWidth
          label={creating ? m(msg("Create assistant")) : m(msg("Save"))}
          disabled={!permitted || !valid || saving}
          onPress={() => void handleSave()}
        />
      </SettingsPage>
    </View>
  );
}
