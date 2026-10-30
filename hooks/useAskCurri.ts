import { useCallback } from "react";
import { useActiveModel } from "@/hooks/useActiveModel";
import type { InvokeAgentPayloadContext } from "@/lib/api/agent";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

/**
 * Sends a request to Curri from outside the chat (Improve with Curri on a
 * profile entry, the profile's gaps). It always starts a new chat with
 * `message` and `context` as the first message, focuses it and opens the
 * chat panel. The chat that was open keeps running, and its own context
 * chips are left as they are.
 */
export function useAskCurri() {
  const createSessionWithInitialAction = useChatSessionStore((state) => state.createSessionWithInitialAction);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

  return useCallback(
    (message: string, context?: InvokeAgentPayloadContext) => {
      setChatDrawerOpen(true);
      createSessionWithInitialAction({
        target_agent_id: "supervisor",
        user_message: message,
        model_group: modelGroup,
        provider: activeModel.provider || "openai",
        // Always a context, so the open chat's chips do not go with this message
        context: context ?? {},
      });
    },
    [setChatDrawerOpen, createSessionWithInitialAction, modelGroup, activeModel.provider]
  );
}
