import { useMemo } from "react";
import { useChatStore } from "@/store/chatStore";

export const useChatSessionState = (sessionId: string | null) => {
  const session = useChatStore((state) =>
    sessionId ? state.sessions[sessionId] : null
  );
  const setActiveAgentId = useChatStore((state) => state.setActiveAgentId);
  const setSelectedModelGroup = useChatStore(
    (state) => state.setSelectedModelGroup
  );

  return useMemo(() => {
    const state = {
      activeAgentId: session?.activeAgentId || "cv-writer",
      selectedModelGroup: session?.selectedModelGroup || "fast",
      setActiveAgentId: (agentId: string) => {
        if (sessionId) {
          setActiveAgentId(sessionId, agentId);
        }
      },
      setSelectedModelGroup: (modelGroup: "fast" | "quality") => {
        if (sessionId) {
          setSelectedModelGroup(sessionId, modelGroup);
        }
      },
    };
    return state;
  }, [sessionId, session, setActiveAgentId, setSelectedModelGroup]);
};
