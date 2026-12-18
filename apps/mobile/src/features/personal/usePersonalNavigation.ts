import { StackActions, useNavigation } from "@react-navigation/native";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";

import { useDeviceType } from "../../native/native-layout-metrics";
import { useAdaptiveWorkspaceLayout } from "../layout/adaptive-workspace-context";
import {
  startOpeningDetail,
  useSelectWorkspaceDetail,
} from "../layout/workspace/useSelectWorkspaceDetail";

export function usePersonalPhone() {
  const { layout } = useAdaptiveWorkspaceLayout();
  return useDeviceType() === "phone" && !layout.usesSplitView;
}

/** Back on a phone returns to the personal page, including its selected server and search. */
export function useOpenPersonalThread(environmentId: EnvironmentId) {
  const navigation = useNavigation();
  const selectDetail = useSelectWorkspaceDetail();
  const phone = usePersonalPhone();
  return (threadId: ThreadId) => {
    const params = { environmentId: String(environmentId), threadId: String(threadId) };
    if (!phone) return selectDetail({ name: "Thread", params });
    startOpeningDetail({ name: "Thread", params });
    navigation.dispatch(StackActions.push("Thread", params));
  };
}
