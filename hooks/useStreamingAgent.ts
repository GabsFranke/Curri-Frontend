import { useCallback, useRef, useEffect, useState } from "react";
import { useStreamingAgentStore } from "@/store/streamingAgentStore";
import { InvokeAgentPayload, UiAction, getAuthToken } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { useApiClient } from "./useApiClient";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "error"
  | "closed";

export type ChatMessageRole = "user" | "assistant" | "system" | "tool";

export interface StreamMessage {
  role: ChatMessageRole;
  content: string;
  timestamp?: string;
  tool_call?: {
    id: string;
    name: string;
    args: Record<string, unknown>;
  };
  tool_call_id?: string;
  metadata?: {
    type: "tool_call" | "tool_result" | "agent_response";
    tool_name?: string;
    agent_type?: string;
    [key: string]: unknown;
  };
}

export type StreamEvent =
  | { event: "token"; data: { text: string } }
  | { event: "message"; data: StreamMessage }
  | { event: "ui_action"; data: UiAction }
  | { event: "end"; data: { status: string } }
  | { event: "error"; data: { message: string } };

interface SessionStreamState {
  state: StreamingAgentState;
  streamingMessage: string;
  messages: StreamMessage[];
  uiAction: UiAction | null;
  activeTaskId: string | null;
}

const getDefaultSessionState = (): SessionStreamState => ({
  state: "idle" as StreamingAgentState,
  streamingMessage: "",
  messages: [],
  uiAction: null,
  activeTaskId: null,
});

/**
 * Session-scoped hook for streaming agent functionality.
 * Provides isolated state and actions for a specific chat session.
 * Uses simplified streaming store only for transient streaming state.
 *
 * @param sessionId - Required session identifier for state isolation
 * @returns Session-specific streaming state and bound actions
 */
export const useStreamingAgent = (sessionId: string | null) => {
  const { createTask, cancelTask } = useApiClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const isClosingRef = useRef(false);

  // Local session-specific state
  const [sessionState, setSessionState] = useState<SessionStreamState>(
    getDefaultSessionState
  );

  // Use simplified streaming store for transient state
  const {
    connectionStatus,
    streamingContent,
    setConnectionStatus,
    setStreamingContent,
    setIsStreaming,
    reset: resetStreamingStore,
  } = useStreamingAgentStore();

  // Update local state when connection status changes
  useEffect(() => {
    setSessionState((prev) => ({ ...prev, state: connectionStatus }));
  }, [connectionStatus]);

  // Update local streaming message when streaming content changes
  useEffect(() => {
    setSessionState((prev) => ({
      ...prev,
      streamingMessage: streamingContent,
    }));
  }, [streamingContent]);

  // Local state management functions
  const setState = useCallback(
    (state: StreamingAgentState) => {
      setConnectionStatus(state);
    },
    [setConnectionStatus]
  );

  const setStreamingMessage = useCallback(
    (message: string | ((prev: string) => string)) => {
      setStreamingContent(message);
    },
    [setStreamingContent]
  );

  const addMessage = useCallback((message: StreamMessage) => {
    setSessionState((prev) => ({
      ...prev,
      messages: [...prev.messages, message],
    }));
  }, []);

  const setUiAction = useCallback((action: UiAction | null) => {
    setSessionState((prev) => ({ ...prev, uiAction: action }));
  }, []);

  const setActiveTaskId = useCallback((taskId: string | null) => {
    setSessionState((prev) => ({ ...prev, activeTaskId: taskId }));
  }, []);

  const streamAgent = useCallback(
    async (payload: InvokeAgentPayload, file?: File) => {
      setStreamingMessage(""); // Reset streaming message state
      if (!sessionId) return;

      // Close existing connection if any
      if (eventSourceRef.current) {
        isClosingRef.current = true;
        eventSourceRef.current.close();
      }

      // Cancel existing task if any
      if (sessionState.activeTaskId) {
        await cancelTask(sessionState.activeTaskId);
      }

      setState("connecting");
      setIsStreaming(true);
      isClosingRef.current = false;

      // Optimistic message creation is now handled by the UI component

      try {
        // Ensure payload has the correct session_id
        const sessionPayload = { ...payload, session_id: sessionId };
        const { taskId } = await createTask(sessionPayload, file);
        setActiveTaskId(taskId);

        const token = await getAuthToken();
        if (!token) {
          throw new Error("Could not retrieve auth token for streaming.");
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
        const url = `${apiUrl}/api/v1/agent/tasks/${taskId}/stream/${encodeURIComponent(
          token
        )}`;

        const es = new EventSource(url);
        eventSourceRef.current = es;
        setState("streaming");

        es.onmessage = (event) => {
          try {
            const parsedData: StreamEvent = JSON.parse(event.data);

            switch (parsedData.event) {
              case "message":
                if ("role" in parsedData.data) {
                  addMessage(parsedData.data as StreamMessage);
                }
                break;
              case "token":
                if ("text" in parsedData.data) {
                  setStreamingMessage(
                    (prev) => prev + (parsedData.data.text || "")
                  );
                }
                break;
              case "ui_action":
                setUiAction(parsedData.data as UiAction);
                break;
              case "end":
                isClosingRef.current = true;
                es.close();
                setState("closed");
                setIsStreaming(false);
                setActiveTaskId(null);
                break;
              case "error":
                if ("message" in parsedData.data) {
                  logger.error("Stream error event received:", parsedData.data);
                  isClosingRef.current = true;
                  es.close();
                  setState("error");
                  setIsStreaming(false);
                  setStreamingMessage(
                    (parsedData.data.message as string) ||
                      "An error occurred during streaming"
                  );
                  setActiveTaskId(null);
                }
                break;
            }
          } catch (error) {
            logger.error("Failed to parse stream event:", error);
            setState("error");
            setIsStreaming(false);
            setStreamingMessage("Failed to parse server response");
            setActiveTaskId(null);
          }
        };

        es.onerror = (error) => {
          if (isClosingRef.current) {
            logger.debug("EventSource closed intentionally.");
            return;
          }
          logger.error("EventSource failed:", error);
          setState("error");
          setIsStreaming(false);
          setStreamingMessage(
            "Connection to the server was lost. Please try again."
          );
          isClosingRef.current = true;
          es.close();
          setActiveTaskId(null);
        };
      } catch (error) {
        logger.error("Failed to start streaming agent:", error);
        setState("error");
        setIsStreaming(false);
        setStreamingMessage(
          "Failed to connect to the server. Please check your connection and try again."
        );
      }
    },
    [
      sessionId,
      sessionState.activeTaskId,
      setState,
      setIsStreaming,
      setActiveTaskId,
      setStreamingMessage,
      addMessage,
      setUiAction,
      createTask,
      cancelTask,
    ]
  );

  const stopStreaming = useCallback(async () => {
    if (!sessionId) return;
    isClosingRef.current = true;

    if (eventSourceRef.current) {
      logger.debug("User manually closing stream.");
      eventSourceRef.current.close();
    }

    if (sessionState.activeTaskId) {
      logger.debug(`Cancelling task: ${sessionState.activeTaskId}`);
      try {
        await cancelTask(sessionState.activeTaskId);
        setActiveTaskId(null);
      } catch (error) {
        logger.error(
          `Failed to cancel task ${sessionState.activeTaskId}`,
          error
        );
      }
    }

    setState("closed");
    setIsStreaming(false);
  }, [
    sessionId,
    sessionState.activeTaskId,
    setState,
    setIsStreaming,
    setActiveTaskId,
    cancelTask,
  ]);

  const clearSession = useCallback(() => {
    if (!sessionId) return;
    stopStreaming();
    setSessionState(getDefaultSessionState());
    resetStreamingStore();
  }, [sessionId, stopStreaming, resetStreamingStore]);

  // Clear UI action after a short delay
  useEffect(() => {
    if (sessionState.uiAction) {
      const timer = setTimeout(() => setUiAction(null), 100);
      return () => clearTimeout(timer);
    }
  }, [sessionState.uiAction, setUiAction]);

  // Reset session state when sessionId changes
  useEffect(() => {
    if (sessionId) {
      setSessionState(getDefaultSessionState());
      resetStreamingStore();
    }
  }, [sessionId, resetStreamingStore]);

  

  return {
    ...sessionState,
    streamAgent,
    stopStreaming,
    clearSession,
    addMessage,
  };
};
