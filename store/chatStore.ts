import { createSelector } from "reselect";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { UiAction, TodoItem } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { fetcherChatMessages } from "@/lib/swrFetchers";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "disconnected" // Lost connection, will retry
  | "reconnecting" // Actively attempting reconnect
  | "interrupted" // Backend task interrupted, can resume
  | "error"
  | "closed";

export interface SessionState {
  messages: ChatMessage[];
  todos: TodoItem[]; // Store todos directly instead of deriving from messages
  streamingMessage: string;
  /** What went wrong with the stream (an error, a dropped connection): shown apart from Curri's text, never saved as it. */
  streamNotice: string;
  uiAction: UiAction | null;
  uiActionQueue: UiAction[]; // Queue for multiple rapid UI actions
  streamState: StreamingAgentState;
  abortController: AbortController | null;
  activeAgentId: string; // Agent selection for this session (persisted per session)
  model_group: "fast" | "quality";
  fastModelId?: string; // Selected fast model for this session
  qualityModelId?: string; // Selected quality model for this session
}

export interface ChatStoreState {
  sessions: Record<string, SessionState>;
}

export interface ChatStoreActions {
  getSessionState: (sessionId: string) => SessionState;
  createNewSession: (
    sessionId: string,
    activeAgentId: string,
    model_group: "fast" | "quality"
  ) => void;
  initiateStream: (sessionId: string) => AbortController;
  updateSessionState: (
    sessionId: string,
    newState: Partial<Omit<SessionState, "abortController">>
  ) => void;
  addMessage: (sessionId: string, message: ChatMessage) => void;
  setMessages: (sessionId: string, messages: ChatMessage[]) => void;
  setFetchedMessages: (sessionId: string, messages: ChatMessage[]) => void;
  revalidateMessages: (sessionId: string) => Promise<void>;
  finalizeStream: (sessionId: string) => void;
  /** Stops the session's run; true when there was a run to stop. */
  stopStream: (sessionId: string) => boolean;
  cleanupSession: (sessionId: string) => void;
  setActiveAgentId: (sessionId: string, agentId: string) => void;
  setFastModel: (sessionId: string, modelId: string) => void;
  setQualityModel: (sessionId: string, modelId: string) => void;
  setModelGroup: (sessionId: string, modelGroup: "fast" | "quality") => void;
  selectIsAgentProcessing: (sessionId: string) => boolean;
  selectActiveStreams: () => Record<string, StreamingAgentState>;
  enqueueUiAction: (sessionId: string, action: UiAction) => void;
  dequeueUiAction: (sessionId: string) => void;
  updateTodosFromApi: (sessionId: string, todos: TodoItem[]) => void;
  persistSessionAgent: (sessionId: string) => void;
  loadPersistedSessionAgent: (sessionId: string) => string | null;
}

/** The abort reason of a stream a newer one replaced: its stream closes, its task is not cancelled. */
export const STREAM_SUPERSEDED = "superseded";

const createDefaultSessionState = (): SessionState => ({
  messages: [],
  todos: [],
  streamingMessage: "",
  streamNotice: "",
  uiAction: null,
  uiActionQueue: [],
  streamState: "idle",
  abortController: null,
  activeAgentId: "auto", // Default to auto (supervisor decides)
  model_group: "fast",
  fastModelId: undefined,
  qualityModelId: undefined,
});

const emptySessionState = createDefaultSessionState();

export const useChatStore = create(
  immer<ChatStoreState & ChatStoreActions>((set, get) => ({
    sessions: {},

    getSessionState: (sessionId: string) => {
      const sessions = get().sessions;
      return sessions[sessionId] || emptySessionState;
    },

    createNewSession: (sessionId, activeAgentId, model_group) => {
      set((state) => {
        if (!state.sessions[sessionId]) {
          logger.debug(
            `[chatStore] Creating new session ${sessionId} with agent ${activeAgentId} and model group ${model_group}`
          );
          state.sessions[sessionId] = {
            ...createDefaultSessionState(),
            activeAgentId,
            model_group,
          };
        }
      });
    },

    selectIsAgentProcessing: (sessionId: string) => {
      const sessionState = get().getSessionState(sessionId);
      return (
        sessionState.streamState === "connecting" ||
        sessionState.streamState === "streaming"
      );
    },

    selectActiveStreams: () => {
      const { sessions } = get();
      const activeStreams: Record<string, StreamingAgentState> = {};
      for (const sessionId in sessions) {
        const { streamState } = sessions[sessionId];
        activeStreams[sessionId] = streamState;
      }
      return activeStreams;
    },

    initiateStream: (sessionId: string) => {
      // A session runs one stream at a time: a previous one still open closes here
      // (its task is left alone: it may be the one this stream reconnects to).
      get().sessions[sessionId]?.abortController?.abort(STREAM_SUPERSEDED);
      const abortController = new AbortController();
      set((state) => {
        const existingSession = state.sessions[sessionId];
        state.sessions[sessionId] = {
          messages: existingSession?.messages || [],
          todos: existingSession?.todos || [],
          streamingMessage: "",
          streamNotice: "",
          uiAction: null,
          uiActionQueue: [],
          streamState: "connecting",
          abortController,
          activeAgentId:
            existingSession?.activeAgentId ||
            createDefaultSessionState().activeAgentId,
          model_group:
            existingSession?.model_group ||
            createDefaultSessionState().model_group,
          fastModelId:
            existingSession?.fastModelId ||
            createDefaultSessionState().fastModelId,
          qualityModelId:
            existingSession?.qualityModelId ||
            createDefaultSessionState().qualityModelId,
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
        session.messages.push(message);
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
        const optimisticMessages = session.messages.filter(
          (msg) => msg.id && msg.id.startsWith("optimistic-")
        );

        // Only replace if we have fetched messages or no optimistic messages exist
        if (fetchedMessages.length > 0 || optimisticMessages.length === 0) {
          // Merge optimistic messages with fetched messages
          // Remove optimistic messages that might have been confirmed by server
          // For file attachments, match by filename in metadata
          const confirmedMessages = fetchedMessages.filter((msg) => {
            return !optimisticMessages.some((opt) => {
              // Check if it's the same message by comparing content and role
              if (opt.content === msg.content && opt.role === msg.role) {
                return true;
              }
              // For file attachments, also check filename
              const optAttachment = opt.metadata?.attachment as
                | { filename?: string }
                | undefined;
              const msgAttachment = msg.metadata?.attachment as
                | { filename?: string }
                | undefined;
              const optFileName =
                opt.metadata?.fileName || optAttachment?.filename;
              const msgFileName =
                msg.metadata?.fileName || msgAttachment?.filename;
              if (
                optFileName &&
                msgFileName &&
                optFileName === msgFileName &&
                opt.role === msg.role
              ) {
                return true;
              }
              return false;
            });
          });
          session.messages = [...optimisticMessages, ...confirmedMessages];
        }
        // If we have optimistic messages and no fetched messages, keep optimistic messages
      });
    },

    revalidateMessages: async (sessionId: string) => {
      logger.debug(
        `[chatStore] Revalidating messages for session ${sessionId}`
      );
      try {
        const fetchedMessages = await fetcherChatMessages(
          `/api/v1/chat/sessions/${sessionId}`
        );
        get().setFetchedMessages(sessionId, fetchedMessages as ChatMessage[]);
        logger.debug(
          `[chatStore] Successfully revalidated messages for session ${sessionId}`
        );
      } catch (error) {
        logger.error(
          `[chatStore] Failed to revalidate messages for session ${sessionId}:`,
          error
        );
      }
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
      const running =
        session?.streamState === "connecting" ||
        session?.streamState === "streaming" ||
        session?.streamState === "reconnecting" ||
        session?.streamState === "disconnected";
      if (!session?.abortController || session.abortController.signal.aborted || !running) return false;
      session.abortController.abort();
      set((state) => {
        const session = state.sessions[sessionId];
        if (session) {
          session.streamState = "closed";
          // The aborted controller stays: the run reads as stopped (runOutcome), not done.
          // The unfinished text is not kept: nothing of it shows after the Stopped note.
          session.streamingMessage = "";
          // Nothing is left to wait for: the offline notice goes with the run.
          session.streamNotice = "";
        }
      });
      return true;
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

    setActiveAgentId: (sessionId, agentId) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.activeAgentId = agentId;
        logger.debug(
          `[chatStore] Set active agent for session ${sessionId} to ${agentId}`
        );
      });
      // Persist to localStorage for QOL on refresh
      get().persistSessionAgent(sessionId);
    },

    setFastModel: (sessionId, modelId) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.fastModelId = modelId;
      });
    },

    setQualityModel: (sessionId, modelId) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.qualityModelId = modelId;
      });
    },

    setModelGroup: (sessionId, modelGroup) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          // This should not happen if createNewSession is called first
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.model_group = modelGroup;
      });
    },

    persistSessionAgent: (sessionId: string) => {
      const session = get().sessions[sessionId];
      if (session) {
        try {
          const key = `session_agent_${sessionId}`;
          localStorage.setItem(key, session.activeAgentId);
          logger.debug(
            `[chatStore] Persisted agent ${session.activeAgentId} for session ${sessionId}`
          );
        } catch (error) {
          logger.warn(
            `[chatStore] Failed to persist session agent to localStorage:`,
            error
          );
        }
      }
    },

    loadPersistedSessionAgent: (sessionId: string) => {
      try {
        const key = `session_agent_${sessionId}`;
        const persistedAgent = localStorage.getItem(key);
        if (persistedAgent) {
          logger.debug(
            `[chatStore] Loaded persisted agent ${persistedAgent} for session ${sessionId}`
          );
          return persistedAgent;
        }
      } catch (error) {
        logger.warn(
          `[chatStore] Failed to load persisted session agent from localStorage:`,
          error
        );
      }
      return null;
    },

    enqueueUiAction: (sessionId: string, action: UiAction) => {
      set((state) => {
        let session = state.sessions[sessionId];
        if (!session) {
          session = createDefaultSessionState();
          state.sessions[sessionId] = session;
        }
        session.uiActionQueue.push(action);
        logger.debug(
          `[chatStore] Enqueued UI action ${action.type} (${action.id}). Queue length: ${session.uiActionQueue.length}`
        );
        // If no action is currently being processed, set it as the current action
        if (!session.uiAction) {
          session.uiAction = action;
          logger.debug(
            `[chatStore] Set ${action.type} (${action.id}) as current action`
          );
        }
      });
    },

    dequeueUiAction: (sessionId: string) => {
      set((state) => {
        const session = state.sessions[sessionId];
        if (!session || !session.uiAction) return;
        
        const currentActionId = session.uiAction.id;
        
        // Remove the current action from the queue
        const currentActionIndex = session.uiActionQueue.findIndex(
          (a) => a.id === currentActionId
        );
        if (currentActionIndex !== -1) {
          session.uiActionQueue.splice(currentActionIndex, 1);
        }
        
        // Set the next action in the queue as current, or null if queue is empty
        const nextAction = session.uiActionQueue[0] || null;
        session.uiAction = nextAction;
        
        logger.debug(
          `[chatStore] Dequeued action ${currentActionId}. Next action: ${nextAction?.id || "none"}. Queue length: ${session.uiActionQueue.length}`
        );
      });
    },

    updateTodosFromApi: (sessionId: string, todos: TodoItem[]) => {
      set((state) => {
        const session = state.sessions[sessionId];
        if (!session) {
          logger.warn(`[chatStore] Cannot update todos - session ${sessionId} not found`);
          return;
        }

        // Directly update todos in the session state
        session.todos = todos;
        
        logger.debug(
          `[chatStore] Updated ${todos.length} todos for session ${sessionId}`
        );
      });
    },
  }))
);

// Remove the synthetic message helper - no longer needed


export const selectStreamState =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.streamState || "idle";

export const selectMessages = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.messages || EMPTY_MESSAGES;

export const selectTodos = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.todos || EMPTY_TODOS;

export const selectSessionMessages = (
  state: ChatStoreState,
  sessionId: string
) => state.sessions[sessionId]?.messages || EMPTY_MESSAGES;

const selectSessionStreamingMessage = (
  state: ChatStoreState,
  sessionId: string
) => state.sessions[sessionId]?.streamingMessage || "";

// Create a stable reference for empty messages
const EMPTY_MESSAGES: ChatMessage[] = [];
const EMPTY_TODOS: TodoItem[] = [];

// Helper function to check if messages are equal
const areMessagesEqual = (a: ChatMessage[], b: ChatMessage[]): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].content !== b[i].content ||
      a[i].role !== b[i].role
    ) {
      return false;
    }
  }
  return true;
};

// Cache for memoization
const combinedMessagesCache = new Map<string, ChatMessage[]>();
let lastMessages: ChatMessage[] = EMPTY_MESSAGES;
let lastStreamingMessage: string = "";
let lastResult: ChatMessage[] = EMPTY_MESSAGES;

export const selectCombinedMessages = createSelector(
  [selectSessionMessages, selectSessionStreamingMessage],
  (messages, streamingMessage) => {
    // Early return for identical references
    if (
      messages === lastMessages &&
      streamingMessage === lastStreamingMessage
    ) {
      return lastResult;
    }

    // Create a cache key
    const key = `${messages.length}-${streamingMessage}`;

    // Check cache first
    if (combinedMessagesCache.has(key)) {
      const cached = combinedMessagesCache.get(key)!;
      // Verify the cached result is still valid
      if (
        (!streamingMessage && areMessagesEqual(cached, messages)) ||
        (streamingMessage && cached.length === messages.length + 1)
      ) {
        lastMessages = messages;
        lastStreamingMessage = streamingMessage;
        lastResult = cached;
        return cached;
      }
    }

    // Only create new array when content actually changes
    if (!streamingMessage) {
      lastMessages = messages;
      lastStreamingMessage = streamingMessage;
      lastResult = messages;
      combinedMessagesCache.set(key, messages);
      return messages; // Return original array when no streaming message
    }

    // When we have a streaming message, create combined array
    const combined = [
      ...messages,
      {
        id: `streaming-agent-message`,
        role: "AGENT" as const,
        content: streamingMessage,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: null,
      },
    ];

    // Cache the result
    combinedMessagesCache.set(key, combined);
    lastMessages = messages;
    lastStreamingMessage = streamingMessage;
    lastResult = combined;

    return combined;
  }
);
