import { useMemo } from "react";
import { useChatStore } from "@/store/chatStore";
import { modelIdForGroup, type ModelGroup } from "@/lib/modelLevels";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ThinkingLevel } from "@/types/modelConfig";

export const useChatSessionState = (sessionId: string | null) => {
  // Scalars, not the whole session: the session object changes on every stream frame.
  const modelGroup = useChatStore((state) => (sessionId ? state.sessions[sessionId]?.model_group : undefined)) || "fast";
  const fastModelId = useChatStore((state) => (sessionId ? state.sessions[sessionId]?.fastModelId : undefined));
  const qualityModelId = useChatStore((state) => (sessionId ? state.sessions[sessionId]?.qualityModelId : undefined));
  const bestModelId = useChatStore((state) => (sessionId ? state.sessions[sessionId]?.bestModelId : undefined));
  const setModelGroup = useChatStore((state) => state.setModelGroup);
  const setFastModel = useChatStore((state) => state.setFastModel);
  const setQualityModel = useChatStore((state) => state.setQualityModel);
  const setBestModel = useChatStore((state) => state.setBestModel);
  const setStoredThinkingLevel = useUserSettingsStore((state) => state.setThinkingLevel);

  // The thinking level is the user's choice for the active model, kept across reloads and chats.
  const activeModelId = modelIdForGroup(modelGroup, { fastModelId, qualityModelId, bestModelId });
  const thinkingLevel = useUserSettingsStore((state) =>
    activeModelId ? state.thinkingLevels[activeModelId] : undefined
  );

  return useMemo(() => {
    const state = {
      model_group: modelGroup,
      fastModelId,
      qualityModelId,
      bestModelId,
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
    modelGroup,
    fastModelId,
    qualityModelId,
    bestModelId,
    activeModelId,
    thinkingLevel,
    setModelGroup,
    setFastModel,
    setQualityModel,
    setBestModel,
    setStoredThinkingLevel,
  ]);
};
