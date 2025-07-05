import { create } from "zustand";
import { persist } from "zustand/middleware";
import { v4 as uuidv4 } from "uuid";
import { mutate } from "swr";
import { InvokeAgentPayload, ApiChatMessage } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { useActiveTaskStore } from "./activeTaskStore";

export interface SessionSummary {
  id: string;
  titlePreview: string;
  lastActivity: string;
  messageCount?: number;
  lastAgentType?: string | null;
}

export type ChatMessageRole =
  | "USER"
  | "AGENT"
  | "SYSTEM"
  | "ERROR"
  | "TOOL_CALL"
  | "TOOL_RESULT";

export interface ChatMessage {
  id?: string;
  role: ChatMessageRole;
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
  addMessage: (sessionId: string, message: ChatMessage) => void;
  startSessionWithInitialAction: (
    payload: Omit<InvokeAgentPayload, "session_id">,
    streamAgent: (payload: InvokeAgentPayload, file?: File) => Promise<void>,
    file?: File
  ) => Promise<void>;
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

      addMessage: (sessionId: string, message: ChatMessage) => {
        const sessionMessagesKey = `/api/v1/chat/sessions/${sessionId}`;
        const apiMessage: ApiChatMessage = {
          id: message.id || `msg-${Date.now()}`,
          role: message.role,
          content: message.text,
          timestamp: message.timestamp,
          agent_type: message.agent_type ?? null,
          metadata: (message.metadata as Record<string, unknown>) ?? null,
        };
        mutate(
          sessionMessagesKey,
          (currentMessages: ApiChatMessage[] = []) => [
            ...currentMessages,
            apiMessage,
          ],
          false
        );
      },

      startSessionWithInitialAction: async (
        payload: Omit<InvokeAgentPayload, "session_id">,
        streamAgent: (
          payload: InvokeAgentPayload,
          file?: File
        ) => Promise<void>,
        file?: File
      ) => {
        if (payload.target_agent_id) {
          useActiveTaskStore
            .getState()
            .setActiveAgentId(payload.target_agent_id);
        }

        const newSessionId = await get().createNewChatSession();
        set({ activeSessionId: newSessionId, error: null });

        const optimisticUserMessage: ApiChatMessage = {
          id: `optimistic-user-${Date.now()}`,
          role: "USER",
          content: payload.user_message || "",
          timestamp: new Date().toISOString(),
          agent_type: null,
          metadata: null,
        };

        const sessionMessagesKey = `/api/v1/chat/sessions/${newSessionId}`;

        // Optimistically update the UI with user message
        mutate(sessionMessagesKey, [optimisticUserMessage], false);

        try {
          await streamAgent(
            {
              ...payload,
              session_id: newSessionId,
            },
            file
          );
          // The streaming hook will handle the rest of the UI updates
          mutate("/api/v1/chat/sessions");
        } catch (error) {
          logger.error("Error in startSessionWithInitialAction:", error);
          const errorApiMessage: ApiChatMessage = {
            id: `error-api-${Date.now()}`,
            role: "ERROR",
            content:
              "Sorry, something went wrong while contacting the AI assistant.",
            timestamp: new Date().toISOString(),
            agent_type: null,
            metadata: null,
          };
          mutate(
            sessionMessagesKey,
            (currentMessages: ApiChatMessage[] = []) => [
              ...currentMessages,
              errorApiMessage,
            ],
            false
          );
        }
      },
    }),
    {
      name: "chat-session-storage",
      partialize: (state) => ({ activeSessionId: state.activeSessionId }),
    }
  )
);
