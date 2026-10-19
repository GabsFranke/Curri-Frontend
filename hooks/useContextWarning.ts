import { useModelConfig } from "./useModelConfig";
import { useChatStore } from "@/store/chatStore";
import { useCurrentSession } from "./useCurrentSession";
import { useActiveModel } from "./useActiveModel";
import {
  getContextSeverity,
  shouldShowWarning as shouldShowWarningFn,
} from "./contextWarningConfig";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

/**
 * Finds the latest agent response with token metadata.
 * Note: promptTokens in agent_response represents the INPUT tokens for that specific LLM call,
 * which includes the conversation history up to that point.
 * This is NOT cumulative across multiple LLM calls.
 */
const findLatestTokenMetadata = (messages: ChatMessage[]) => {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (
      message.metadata?.type === "agent_response" &&
      message.metadata?.promptTokens
    ) {
      return message.metadata;
    }
  }
  return null;
};

export const useContextWarning = () => {
  const sessionId = useCurrentSession();
  const { sessions } = useChatStore();
  const { getModelById } = useModelConfig();

  const session = sessionId ? sessions[sessionId] : undefined;
  const { modelId: activeModelId } = useActiveModel(
    session?.model_group || "fast",
    session?.fastModelId,
    session?.qualityModelId
  );

  const model = activeModelId ? getModelById(activeModelId) : undefined;
  const messages = session?.messages;

  if (!model || !messages || messages.length === 0 || !model.maxContextLength) {
    return {
      showWarning: false,
      severity: "low" as const,
      percentage: 0,
    };
  }

  const maxContextLength = model.maxContextLength;
  const latestMetadata = findLatestTokenMetadata(messages);

  // Cached prompt tokens are reported apart from promptTokens but still fill the context window
  const promptTokens =
    ((latestMetadata?.promptTokens as number) || 0) +
    ((latestMetadata?.cacheReadTokens as number) || 0) +
    ((latestMetadata?.cacheWriteTokens as number) || 0);
  const maxOutputTokens = (latestMetadata?.maxOutputTokens as number) || 16384; // Default fallback

  if (!maxContextLength || promptTokens === 0) {
    return {
      showWarning: false,
      severity: "low" as const,
      percentage: 0,
    };
  }

  const contextPressure = promptTokens + maxOutputTokens;
  const percentage = (contextPressure / maxContextLength) * 100;

  // console.debug(
  //   `[Context Warning] Prompt: ${promptTokens}, Max Output: ${maxOutputTokens}, Total Pressure: ${contextPressure}, Max Context: ${maxContextLength}, Percentage: ${percentage.toFixed(
  //     2
  //   )}%`
  // );

  const showWarning = shouldShowWarningFn(percentage);
  const severity = getContextSeverity(percentage);

  return {
    showWarning,
    severity,
    percentage,
  };
};
