import { useCallback } from "react";
import { useActiveModel } from "@/hooks/useActiveModel";
import type { InvokeAgentPayloadContext } from "@/lib/api/agent";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

/**
 * Sends a request to Curri from outside the chat (Rewrite with Curri on a
 * CV line, Improve with Curri on a profile entry): opens the chat and sends
 * `message` through the open chat, or starts a chat with it and `context`
 * when none is open. The caller puts the entity in the chat context first.
 * A request made while an earlier one still waits for Curri joins it, so
 * both are sent.
 */
export function useAskCurri() {
  const requestMessage = useChatContextStore((state) => state.requestMessage);
  const createSessionWithInitialAction = useChatSessionStore((state) => state.createSessionWithInitialAction);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

  return useCallback(
    (message: string, context?: InvokeAgentPayloadContext) => {
      setChatDrawerOpen(true);
      if (useChatSessionStore.getState().focusedSessionId) {
        const waiting = useChatContextStore.getState().pendingMessage;
        requestMessage(waiting ? `${waiting}\n\n${message}` : message);
        return;
      }
      createSessionWithInitialAction({
        target_agent_id: "supervisor",
        user_message: message,
        model_group: modelGroup,
        provider: activeModel.provider || "openai",
        ...(context && { context }),
      });
    },
    [setChatDrawerOpen, requestMessage, createSessionWithInitialAction, modelGroup, activeModel.provider]
  );
}
