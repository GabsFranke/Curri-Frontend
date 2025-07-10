import { useCallback, useRef, useEffect } from "react";
import { ChatMessageRole } from "@/store/chatSessionStore";
import { InvokeAgentPayload, UiAction, getAuthToken } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { useApiClient } from "./useApiClient";
import { useStreamingAgentStore } from "@/store/streamingAgentStore";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "error"
  | "closed";

export interface StreamMessage {
  role: ChatMessageRole;
  content: string;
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

export const useStreamingAgent = () => {
  const {
    state,
    streamingMessage,
    messages,
    uiAction,
    setState,
    setStreamingMessage,
    addMessage,
    setUiAction,
    resetState,
    activeTaskId,
    setActiveTaskId,
  } = useStreamingAgentStore();

  const { createTask, cancelTask } = useApiClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const isClosingRef = useRef(false);

  const streamAgent = useCallback(
    async (payload: InvokeAgentPayload, file?: File) => {
      if (eventSourceRef.current) {
        isClosingRef.current = true;
        eventSourceRef.current.close();
      }
      if (activeTaskId) {
        await cancelTask(activeTaskId);
      }

      resetState();
      setState("connecting");
      isClosingRef.current = false;

      try {
        const { taskId } = await createTask(payload, file);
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
                setActiveTaskId(null);
                break;
              case "error":
                if ("message" in parsedData.data) {
                  logger.error("Stream error event received:", parsedData.data);
                  isClosingRef.current = true;
                  es.close();
                  setState("error");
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
        setStreamingMessage(
          "Failed to connect to the server. Please check your connection and try again."
        );
      }
    },
    [
      resetState,
      setState,
      addMessage,
      setStreamingMessage,
      setUiAction,
      createTask,
      cancelTask,
      activeTaskId,
      setActiveTaskId,
    ]
  );

  const stopStreaming = useCallback(async () => {
    isClosingRef.current = true;
    if (eventSourceRef.current) {
      logger.debug("User manually closing stream.");
      eventSourceRef.current.close();
    }
    if (activeTaskId) {
      logger.debug(`Cancelling task: ${activeTaskId}`);
      try {
        await cancelTask(activeTaskId);
        setActiveTaskId(null);
      } catch (error) {
        logger.error(`Failed to cancel task ${activeTaskId}`, error);
      }
    }
    setState("closed");
  }, [setState, cancelTask, activeTaskId, setActiveTaskId]);

  useEffect(() => {
    if (uiAction) {
      const timer = setTimeout(() => setUiAction(null), 100);
      return () => clearTimeout(timer);
    }
  }, [uiAction, setUiAction]);

  return {
    state,
    streamAgent,
    streamingMessage,
    messages,
    uiAction,
    stopStreaming,
  };
};
