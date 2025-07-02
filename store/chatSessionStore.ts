import { create } from "zustand";
import { persist } from "zustand/middleware";
import { v4 as uuidv4 } from "uuid";
import { mutate } from "swr";
import {
  invokeAgent,
  InvokeAgentPayload,
  ApiChatMessage,
  UiAction,
  AgentResponse,
} from "@/lib/apiClient";
import logger from "@/lib/logger";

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
  uiActionToProcess: UiAction | null;
}

interface ChatSessionActions {
  createNewChatSession: () => Promise<string>;
  setActiveSessionId: (sessionId: string | null) => void;
  clearError: () => void;
  clearUiActionToProcess: () => void;
  startSessionWithInitialAction: (
    payload: Omit<InvokeAgentPayload, "session_id">,
    file?: File
  ) => Promise<void>;
}

const initialState: ChatSessionState = {
  activeSessionId: null,
  error: null,
  uiActionToProcess: null,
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

      clearUiActionToProcess: () => {
        set({ uiActionToProcess: null });
      },

      startSessionWithInitialAction: async (
        payload: Omit<InvokeAgentPayload, "session_id">,
        file?: File
      ) => {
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
          const response = await invokeAgent(
            {
              ...payload,
              session_id: newSessionId,
            },
            file
          );

          const agentResponse = response.data as AgentResponse;

          if (agentResponse.uiAction) {
            set({ uiActionToProcess: agentResponse.uiAction });
          }

          // Append agent messages to the existing messages
          mutate(
            sessionMessagesKey,
            (currentMessages: ApiChatMessage[] = []) => {
              const existingIds = new Set(currentMessages.map((msg) => msg.id));
              const newMessages = agentResponse.agentMessages.filter(
                (msg) => !existingIds.has(msg.id)
              );
              return [...currentMessages, ...newMessages];
            },
            true
          );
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
