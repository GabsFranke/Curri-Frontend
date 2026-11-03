import { useMemo } from "react";
import { useChatStore } from "@/store/chatStore";
import type { ThinkingLevel } from "@/types/modelConfig";

export const useChatSessionState = (sessionId: string | null) => {
  const session = useChatStore((state) =>
    sessionId ? state.sessions[sessionId] : null
  );
  const setModelGroup = useChatStore((state) => state.setModelGroup);
  const setFastModel = useChatStore((state) => state.setFastModel);
  const setQualityModel = useChatStore((state) => state.setQualityModel);
  const setThinkingLevel = useChatStore((state) => state.setThinkingLevel);

  return useMemo(() => {
    const state = {
      model_group: session?.model_group || "fast",
      fastModelId: session?.fastModelId,
      qualityModelId: session?.qualityModelId,
      thinkingLevel: session?.thinkingLevel,
      setThinkingLevel: (level: ThinkingLevel | undefined) => {
        if (sessionId) {
          setThinkingLevel(sessionId, level);
        }
      },
      setModelGroup: (modelGroup: "fast" | "quality") => {
        if (sessionId) {
          setModelGroup(sessionId, modelGroup);
        }
      },
      setFastModel: (modelId: string) => {
        if (sessionId) {
          setFastModel(sessionId, modelId);
        }
      },
      setQualityModel: (modelId: string) => {
        if (sessionId) {
          setQualityModel(sessionId, modelId);
        }
      },
    };
    return state;
  }, [
    sessionId,
    session,
    setModelGroup,
    setFastModel,
    setQualityModel,
    setThinkingLevel,
  ]);
};
