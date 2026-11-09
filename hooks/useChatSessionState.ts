import { useMemo } from "react";
import { useChatStore } from "@/store/chatStore";
import { modelIdForGroup, type ModelGroup } from "@/lib/modelLevels";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ThinkingLevel } from "@/types/modelConfig";

export const useChatSessionState = (sessionId: string | null) => {
  const session = useChatStore((state) =>
    sessionId ? state.sessions[sessionId] : null
  );
  const setModelGroup = useChatStore((state) => state.setModelGroup);
  const setFastModel = useChatStore((state) => state.setFastModel);
  const setQualityModel = useChatStore((state) => state.setQualityModel);
  const setBestModel = useChatStore((state) => state.setBestModel);
  const setStoredThinkingLevel = useUserSettingsStore((state) => state.setThinkingLevel);

  // The thinking level is the user's choice for the active model, kept across reloads and chats.
  const modelGroup = session?.model_group || "fast";
  const activeModelId = modelIdForGroup(modelGroup, {
    fastModelId: session?.fastModelId,
    qualityModelId: session?.qualityModelId,
    bestModelId: session?.bestModelId,
  });
  const thinkingLevel = useUserSettingsStore((state) =>
    activeModelId ? state.thinkingLevels[activeModelId] : undefined
  );

  return useMemo(() => {
    const state = {
      model_group: modelGroup,
      fastModelId: session?.fastModelId,
      qualityModelId: session?.qualityModelId,
      bestModelId: session?.bestModelId,
      thinkingLevel,
      setThinkingLevel: (level: ThinkingLevel | undefined) => {
        if (activeModelId) {
          setStoredThinkingLevel(activeModelId, level);
        }
      },
      setModelGroup: (modelGroup: ModelGroup) => {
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
      setBestModel: (modelId: string) => {
        if (sessionId) {
          setBestModel(sessionId, modelId);
        }
      },
    };
    return state;
  }, [
    sessionId,
    session,
    modelGroup,
    activeModelId,
    thinkingLevel,
    setModelGroup,
    setFastModel,
    setQualityModel,
    setBestModel,
    setStoredThinkingLevel,
  ]);
};
