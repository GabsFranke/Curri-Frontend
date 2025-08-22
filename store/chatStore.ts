import { createSelector } from "reselect";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { ChatMessage } from "@/components/features/chat/types/chat.types";
import { UiAction } from "@/lib/apiClient";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "error"
  | "closed";

export interface SessionState {
  messages: ChatMessage[];
  streamingMessage: string;
  uiAction: UiAction | null;
  streamState: StreamingAgentState;
  abortController: AbortController | null;
}

export interface ChatStoreState {
  sessions: Record<string, SessionState>;
}

export interface ChatStoreActions {
  getSessionState: (sessionId: string) => SessionState;
  initiateStream: (sessionId: string) => AbortController;
  updateSessionState: (
    sessionId: string,
    newState: Partial<Omit<SessionState, "abortController">>
  ) => void;
  addMessage: (sessionId: string, message: ChatMessage) => void;
  setMessages: (sessionId: string, messages: ChatMessage[]) => void;
  setFetchedMessages: (sessionId: string, messages: ChatMessage[]) => void;
  finalizeStream: (sessionId: string) => void;
  stopStream: (sessionId: string) => void;
  cleanupSession: (sessionId: string) => void;
  selectIsAgentProcessing: (sessionId: string) => boolean;
}

const createDefaultSessionState = (): SessionState => ({
  messages: [],
  streamingMessage: "",
  uiAction: null,
  streamState: "idle",
  abortController: null,
});

const emptySessionState = createDefaultSessionState();

export const useChatStore = create(
  immer<ChatStoreState & ChatStoreActions>((set, get) => ({
    sessions: {},

    getSessionState: (sessionId: string) => {
      const sessions = get().sessions;
      return sessions[sessionId] || emptySessionState;
    },

    selectIsAgentProcessing: (sessionId: string) => {
      const sessionState = get().getSessionState(sessionId);
      return (
        sessionState.streamState === "connecting" ||
        sessionState.streamState === "streaming"
      );
    },

    initiateStream: (sessionId: string) => {
      const abortController = new AbortController();
      set((state) => {
        const existingSession = state.sessions[sessionId];
        state.sessions[sessionId] = {
          messages: existingSession?.messages || [],
          streamingMessage: "",
          uiAction: null,
          streamState: "connecting",
          abortController,
        };
      });
      return abortController;
    },

    updateSessionState: (sessionId, newState) => {
      set((state) => {
        const session = state.sessions[sessionId];
        if (session) {
          Object.assign(session, newState);
        }
      });
    },

    addMessage: (sessionId, message) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.messages.push({ ...message });
      });
    },

    setMessages: (sessionId, messages) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.messages = messages;
      });
    },

    setFetchedMessages: (sessionId, fetchedMessages) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        
        // Preserve optimistic messages (those with IDs starting with "optimistic-")
        const optimisticMessages = session.messages.filter(msg => 
          msg.id && msg.id.startsWith('optimistic-')
        );
        
        // Only replace if we have fetched messages or no optimistic messages exist
        if (fetchedMessages.length > 0 || optimisticMessages.length === 0) {
          // Merge optimistic messages with fetched messages
          // Remove optimistic messages that might have been confirmed by server
          const confirmedMessages = fetchedMessages.filter(msg => 
            !optimisticMessages.some(opt => opt.content === msg.content && opt.role === msg.role)
          );
          session.messages = [...optimisticMessages, ...confirmedMessages];
        }
        // If we have optimistic messages and no fetched messages, keep optimistic messages
      });
    },

    finalizeStream: (sessionId) => {
      set((state) => {
        const session = state.sessions[sessionId];
        if (session && session.streamingMessage) {
          const finalMessage: ChatMessage = {
            id: `agent-message-${Date.now()}`, // Or generate a more robust ID
            role: "AGENT",
            content: session.streamingMessage,
            timestamp: new Date().toISOString(),
            agent_type: null, // Populate as needed
            metadata: null, // Populate as needed
          };
          session.messages.push(finalMessage);
          session.streamingMessage = ""; // Clear the streaming message
        }
      });
    },

    stopStream: (sessionId) => {
      const session = get().sessions[sessionId];
      if (session && session.abortController) {
        session.abortController.abort();
        set((state) => {
          const session = state.sessions[sessionId];
          if (session) {
            session.streamState = "closed";
            session.abortController = null;
          }
        });
      }
    },

    cleanupSession: (sessionId) => {
      set((state) => {
        const session = state.sessions[sessionId];
        if (session) {
          session.abortController?.abort();
          delete state.sessions[sessionId];
        }
      });
    },
  }))
);

const EMPTY_MESSAGES: ChatMessage[] = [];

export const selectStreamState =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.streamState || "idle";

export const selectMessages = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.messages || EMPTY_MESSAGES;

export const selectSessionMessages = (
  state: ChatStoreState,
  sessionId: string
) => state.sessions[sessionId]?.messages || EMPTY_MESSAGES;

const selectSessionStreamingMessage = (
  state: ChatStoreState,
  sessionId: string
) => state.sessions[sessionId]?.streamingMessage || "";

export const selectCombinedMessages = createSelector(
  [selectSessionMessages, selectSessionStreamingMessage],
  (messages, streamingMessage) => {
    const combined = [...messages];
    if (streamingMessage) {
      combined.push({
        id: `streaming-agent-message`,
        role: "AGENT", // Simplified role for streaming message
        content: streamingMessage,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: null,
      });
    }
    return combined;
  }
);
