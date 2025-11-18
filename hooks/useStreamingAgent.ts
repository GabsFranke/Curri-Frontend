import { useCallback, useRef, useEffect } from "react";
import { mutate } from "swr";
import { useChatStore, selectStreamState } from "@/store/chatStore";
import { selectUiAction, selectStreamingMessage } from "@/store/chat/selectors";
import type { InvokeAgentPayload, UiAction } from "@/lib/api";
import { getAuthToken } from "@/lib/api";
import logger from "@/lib/logger";
import { useApiClient } from "./useApiClient";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "error"
  | "closed";

export type ChatMessageRole =
  | "USER"
  | "AGENT"
  | "SYSTEM"
  | "ERROR"
  | "TOOL_RESULT"
  | "TOOL_CALL";

export type StreamEvent =
  | { event: "token"; data: { text: string } }
  | { event: "message"; data: ChatMessage }
  | { event: "ui_action"; data: UiAction }
  | { event: "end"; data: { status: string } }
  | { event: "error"; data: { message: string } };

export const useStreamingAgent = (sessionId: string | null) => {
  const { createTask, cancelTask } = useApiClient();
  const eventSourceRef = useRef<EventSource | null>(null);

  // Zustand store integration
  const initiateStream = useChatStore((state) => state.initiateStream);
  const updateSessionState = useChatStore((state) => state.updateSessionState);
  const addMessageToStore = useChatStore((state) => state.addMessage);
  const finalizeStream = useChatStore((state) => state.finalizeStream);
  const stopStreamInStore = useChatStore((state) => state.stopStream);
  const getSessionState = useChatStore((state) => state.getSessionState);
  const updateActiveAgentFromMessages = useChatStore(
    (state) => state.updateActiveAgentFromMessages
  );

  const state = useChatStore(selectStreamState(sessionId || ""));
  const uiAction = useChatStore(selectUiAction(sessionId || ""));
  const streamingMessage = useChatStore(
    selectStreamingMessage(sessionId || "")
  );

  const streamAgent = useCallback(
    async (payload: InvokeAgentPayload, file?: File) => {
      if (!sessionId) return;

      const controller = initiateStream(sessionId);
      const signal = controller.signal;

      try {
        const sessionPayload = { ...payload, session_id: sessionId };
        const { taskId } = await createTask(sessionPayload, file);

        mutate("/api/v1/chat/sessions");

        updateSessionState(sessionId, {
          streamingMessage: "",
          uiAction: null,
        });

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
        updateSessionState(sessionId, { streamState: "streaming" });

        logger.debug(`EventSource created for URL: ${url}`);

        signal.addEventListener("abort", () => {
          es.close();
          cancelTask(taskId).catch((err) =>
            logger.error(`Failed to cancel task ${taskId}`, err)
          );
          logger.debug(`Stream aborted for session ${sessionId}`);
        });

        es.onopen = () => {
          logger.debug(`EventSource connection opened for session ${sessionId}`);
        };

        es.onmessage = (event) => {
          logger.debug(`Received SSE message:`, event.data);
          try {
            const parsedData: StreamEvent = JSON.parse(event.data);

            switch (parsedData.event) {
              case "message":
                const message = parsedData.data as ChatMessage;
                addMessageToStore(sessionId, message);

                // If the message has an agent_type, update the active agent
                if (message.role === "AGENT" && message.agent_type) {
                  logger.debug(
                    `[useStreamingAgent] Received AGENT message with agent_type: ${message.agent_type}`
                  );
                  updateActiveAgentFromMessages(sessionId);
                }
                break;
              case "token":
                updateSessionState(sessionId, {
                  streamingMessage:
                    (getSessionState(sessionId).streamingMessage || "") +
                    (parsedData.data.text || ""),
                });
                break;
              case "ui_action":
                updateSessionState(sessionId, {
                  uiAction: parsedData.data as UiAction,
                });
                break;
              case "end":
                finalizeStream(sessionId);
                es.close();
                updateSessionState(sessionId, { streamState: "closed" });
                updateActiveAgentFromMessages(sessionId);
                mutate("/api/v1/chat/sessions");
                break;
              case "error":
                logger.error("Stream error event received:", parsedData.data);
                es.close();
                updateSessionState(sessionId, {
                  streamState: "error",
                  streamingMessage:
                    (parsedData.data.message as string) ||
                    "An error occurred during streaming",
                });
                break;
            }
          } catch (error) {
            logger.error("Failed to parse stream event:", error);
            updateSessionState(sessionId, {
              streamState: "error",
              streamingMessage: "Failed to parse server response",
            });
          }
        };

        es.onerror = (error) => {
          if (signal.aborted) {
            logger.debug("EventSource closed intentionally via abort.");
            return;
          }
          logger.error("EventSource failed:", error);
          updateSessionState(sessionId, {
            streamState: "error",
            streamingMessage:
              "Connection to the server was lost. Please try again.",
          });
          es.close();
        };
      } catch (error) {
        logger.error("Failed to start streaming agent:", error);
        updateSessionState(sessionId, {
          streamState: "error",
          streamingMessage:
            "Failed to connect to the server. Please check your connection and try again.",
        });
      }
    },
    [
      sessionId,
      initiateStream,
      updateSessionState,
      addMessageToStore,
      createTask,
      cancelTask,
      getSessionState,
      finalizeStream,
      updateActiveAgentFromMessages,
    ]
  );

  const stopStreaming = useCallback(async () => {
    if (sessionId) {
      stopStreamInStore(sessionId);
    }
  }, [sessionId, stopStreamInStore]);

  const addMessage = useCallback(
    (message: ChatMessage) => {
      if (sessionId) {
        addMessageToStore(sessionId, message);
      }
    },
    [sessionId, addMessageToStore]
  );

  // Clear UI action after a short delay
  useEffect(() => {
    if (uiAction && sessionId) {
      const timer = setTimeout(
        () => updateSessionState(sessionId, { uiAction: null }),
        100
      );
      return () => clearTimeout(timer);
    }
  }, [uiAction, sessionId, updateSessionState]);

  return {
    state,
    // messages, // This is now coming from the context, but we keep it for now to avoid breaking changes
    streamingMessage,
    uiAction,
    streamAgent,
    stopStreaming,
    addMessage,
  };
};
