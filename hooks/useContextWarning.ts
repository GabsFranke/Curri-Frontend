import { useModelConfig } from "./useModelConfig";
import { useChatStore } from "@/store/chatStore";
import { useCurrentSession } from "./useCurrentSession";
import { useActiveModel } from "./useActiveModel";
import {
  CONTEXT_WARNING_THRESHOLDS,
  getContextSeverity,
  shouldShowWarning as shouldShowWarningFn,
} from "./contextWarningConfig";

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
  const lastMessage = messages[messages.length - 1];
  const totalTokens =
    (lastMessage.metadata as { totalTokens?: number })?.totalTokens || 0;

  if (!maxContextLength || totalTokens === 0) {
    return {
      showWarning: false,
      severity: "low" as const,
      percentage: 0,
    };
  }

  const percentage = (totalTokens / maxContextLength) * 100;
  const showWarning = shouldShowWarningFn(percentage);
  const severity = getContextSeverity(percentage);

  return {
    showWarning,
    severity,
    percentage,
  };
};
