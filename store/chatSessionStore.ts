import { create } from "zustand";
import { persist } from "zustand/middleware";
import { v4 as uuidv4 } from "uuid";
export interface SessionSummary {
  id: string;
  titlePreview: string;
  lastActivity: string;
  messageCount?: number;
  lastAgentType?: string | null;
}

export interface ChatMessage {
  id?: string;
  type: "USER" | "AGENT" | "SYSTEM" | "ERROR" | "TOOL_CALL" | "TOOL_RESULT";
  text: string;
  timestamp: string;
  isLoading?: boolean;
  agent_type?: string | null;
  metadata?: {
    tool_name?: string;
    tool_input?: unknown;
    tool_output?: unknown;
    tool_call_id?: string;
    status?: "success" | "error";
    [key: string]: unknown;
  } | null;
}

interface ChatSessionState {
  activeSessionId: string | null;
  error: string | null;
}

interface ChatSessionActions {
  createNewChatSession: () => Promise<string>;
  setActiveSessionId: (sessionId: string | null) => void;
  clearError: () => void;
  // TODO: Add actions for updating session (e.g., title, last message preview) if needed
}

const initialState: ChatSessionState = {
  activeSessionId: null,
  error: null,
};

export const useChatSessionStore = create<
  ChatSessionState & ChatSessionActions
>()(
  persist(
    (set, get) => ({
      ...initialState,

      createNewChatSession: async () => {
        const newSessionId = uuidv4();

        set({
          activeSessionId: newSessionId,
          error: null,
        });

        return newSessionId;
      },

      setActiveSessionId: (sessionId: string | null) => {
        if (get().activeSessionId !== sessionId) {
          set({ activeSessionId: sessionId });
        } else if (sessionId === null && get().activeSessionId !== null) {
          set({ activeSessionId: null });
        }
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: "chat-session-storage",
      partialize: (state) => ({ activeSessionId: state.activeSessionId }),
    }
  )
);
