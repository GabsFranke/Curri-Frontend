import { useMemo } from "react";
import { useChatStore } from "@/store/chatStore";

export const useChatSessionState = (sessionId: string | null) => {
  const session = useChatStore((state) =>
    sessionId ? state.sessions[sessionId] : null
  );
  const setModelGroup = useChatStore((state) => state.setModelGroup);
  const setFastModel = useChatStore((state) => state.setFastModel);
  const setQualityModel = useChatStore((state) => state.setQualityModel);

  return useMemo(() => {
    const state = {
      model_group: session?.model_group || "fast",
      fastModelId: session?.fastModelId,
      qualityModelId: session?.qualityModelId,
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
  ]);
};
