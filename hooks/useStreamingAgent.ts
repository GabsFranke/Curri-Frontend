import { useCallback, useRef, useEffect } from "react";
import { mutate } from "swr";
import { useChatStore, selectStreamState } from "@/store/chatStore";
import { selectUiAction, selectStreamingMessage } from "@/store/chat/selectors";
import type { InvokeAgentPayload, UiAction } from "@/lib/api";
import { getAuthToken, getTaskStatus } from "@/lib/api";
import logger from "@/lib/logger";
import { useApiClient } from "./useApiClient";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { waitForOnline } from "./useNetworkStatus";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "disconnected"
  | "reconnecting"
  | "interrupted"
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

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_BASE_DELAY = 1000;

export const useStreamingAgent = (sessionId: string | null) => {
  const { createTask, cancelTask } = useApiClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const currentTaskIdRef = useRef<string | null>(null);
  const reconnectAttemptsRef = useRef(0);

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
  const revalidateMessages = useChatStore((state) => state.revalidateMessages);
  const enqueueUiAction = useChatStore((state) => state.enqueueUiAction);

  const state = useChatStore(selectStreamState(sessionId || ""));
  const uiAction = useChatStore(selectUiAction(sessionId || ""));
  const streamingMessage = useChatStore(
    selectStreamingMessage(sessionId || "")
  );

  // Throttle UI action enqueuing to prevent overwhelming the UI
  const uiActionThrottleRef = useRef<NodeJS.Timeout | null>(null);
  const pendingUiActionsRef = useRef<UiAction[]>([]);

  const throttledEnqueueUiAction = useCallback(
    (sid: string, action: UiAction) => {
      pendingUiActionsRef.current.push(action);

      if (uiActionThrottleRef.current) {
        return; // Already scheduled
      }

      uiActionThrottleRef.current = setTimeout(() => {
        const actionsToEnqueue = [...pendingUiActionsRef.current];
        pendingUiActionsRef.current = [];
        uiActionThrottleRef.current = null;

        // Enqueue all pending actions at once
        actionsToEnqueue.forEach((a) => enqueueUiAction(sid, a));
        
        logger.debug(
          `[useStreamingAgent] Enqueued ${actionsToEnqueue.length} UI actions for session ${sid}`
        );
      }, 100); // 100ms throttle window
    },
    [enqueueUiAction]
  );

  /**
   * Handle incoming stream messages
   */
  const handleStreamMessage = useCallback(
    (event: MessageEvent, sid: string, es: EventSource) => {
      try {
        const parsedData: StreamEvent = JSON.parse(event.data);

        switch (parsedData.event) {
          case "message":
            const message = parsedData.data as ChatMessage;
            addMessageToStore(sid, message);

            if (message.role === "AGENT" && message.agent_type) {
              logger.debug(
                `[useStreamingAgent] Received AGENT message with agent_type: ${message.agent_type}`
              );
              updateActiveAgentFromMessages(sid);
            }
            break;
          case "token":
            updateSessionState(sid, {
              streamingMessage:
                (getSessionState(sid).streamingMessage || "") +
                (parsedData.data.text || ""),
            });
            break;
          case "ui_action":
            throttledEnqueueUiAction(sid, parsedData.data as UiAction);
            break;
          case "end":
            finalizeStream(sid);
            es.close();
            updateSessionState(sid, { streamState: "closed" });
            updateActiveAgentFromMessages(sid);
            currentTaskIdRef.current = null;
            mutate("/api/v1/chat/sessions");
            break;
          case "error":
            logger.error("Stream error event received:", parsedData.data);
            es.close();
            updateSessionState(sid, {
              streamState: "error",
              streamingMessage:
                (parsedData.data.message as string) ||
                "An error occurred during streaming",
            });
            currentTaskIdRef.current = null;
            break;
        }
      } catch (error) {
        logger.error("Failed to parse stream event:", error);
      }
    },
    [
      addMessageToStore,
      updateSessionState,
      getSessionState,
      finalizeStream,
      updateActiveAgentFromMessages,
      throttledEnqueueUiAction,
    ]
  );

  /**
   * Attempt to reconnect to an existing task stream
   */
  const attemptReconnect = useCallback(
    async (taskId: string, signal: AbortSignal): Promise<boolean> => {
      if (!sessionId || signal.aborted) return false;

      try {
        // Check if task is still active
        const taskStatus = await getTaskStatus(taskId);
        if (!taskStatus.canReconnect) {
          logger.debug(
            `[useStreamingAgent] Task ${taskId} no longer reconnectable (status: ${taskStatus.status})`
          );
          // Revalidate messages to get final state
          await revalidateMessages(sessionId);
          updateSessionState(sessionId, { streamState: "idle" });
          return false;
        }

        const token = await getAuthToken();
        if (!token) {
          throw new Error("Could not retrieve auth token for reconnection");
        }

        // Close existing EventSource
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
        const url = `${apiUrl}/api/v1/agent/tasks/${taskId}/stream/${encodeURIComponent(token)}`;

        logger.debug(`[useStreamingAgent] Reconnecting to task ${taskId}`);
        updateSessionState(sessionId, { streamState: "reconnecting" });

        const es = new EventSource(url);
        eventSourceRef.current = es;

        return new Promise((resolve) => {
          const timeout = setTimeout(() => {
            if (es.readyState !== EventSource.OPEN) {
              es.close();
              resolve(false);
            }
          }, 10000);

          // Set up abort listener for the reconnected stream
          const abortHandler = () => {
            es.close();
            cancelTask(taskId).catch((err) =>
              logger.error(`Failed to cancel task ${taskId}`, err)
            );
            logger.debug(`Reconnected stream aborted for session ${sessionId}`);
          };

          signal.addEventListener("abort", abortHandler);

          es.onopen = () => {
            clearTimeout(timeout);
            logger.debug(
              `[useStreamingAgent] Reconnected to task ${taskId}`
            );
            updateSessionState(sessionId, { streamState: "streaming" });
            reconnectAttemptsRef.current = 0;
            resolve(true);
          };

          es.onmessage = (event) => {
            handleStreamMessage(event, sessionId, es);
          };

          es.onerror = () => {
            clearTimeout(timeout);
            signal.removeEventListener("abort", abortHandler);
            es.close();
            resolve(false);
          };

          // Clean up abort listener when stream ends normally
          const originalOnMessage = es.onmessage;
          es.onmessage = (event) => {
            try {
              const parsedData: StreamEvent = JSON.parse(event.data);
              if (parsedData.event === "end" || parsedData.event === "error") {
                signal.removeEventListener("abort", abortHandler);
              }
            } catch (_e) {
              // Ignore parse errors
            }
            if (originalOnMessage) {
              originalOnMessage.call(es, event);
            }
          };
        });
      } catch (error) {
        logger.error(
          `[useStreamingAgent] Reconnection attempt failed:`,
          error
        );
        return false;
      }
    },
    [sessionId, updateSessionState, revalidateMessages, cancelTask, handleStreamMessage]
  );

  /**
   * Handle stream disconnection with automatic reconnection
   */
  const handleDisconnection = useCallback(
    async (taskId: string, signal: AbortSignal) => {
      if (!sessionId || signal.aborted) return;

      logger.debug(
        `[useStreamingAgent] Handling disconnection for task ${taskId}`
      );

      // Check if we're offline
      if (!navigator.onLine) {
        updateSessionState(sessionId, {
          streamState: "disconnected",
          streamingMessage:
            "Connection lost. Waiting for network to reconnect...",
        });

        // Wait for network to come back
        await waitForOnline();

        if (signal.aborted) return;
      }

      // Attempt reconnection with exponential backoff
      while (
        reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS &&
        !signal.aborted
      ) {
        reconnectAttemptsRef.current++;
        const delay =
          RECONNECT_BASE_DELAY *
          Math.pow(2, reconnectAttemptsRef.current - 1);

        logger.debug(
          `[useStreamingAgent] Reconnection attempt ${reconnectAttemptsRef.current}/${MAX_RECONNECT_ATTEMPTS} in ${delay}ms`
        );

        await new Promise((resolve) => setTimeout(resolve, delay));

        if (signal.aborted) return;

        const success = await attemptReconnect(taskId, signal);
        if (success) {
          return;
        }
      }

      // All reconnection attempts failed
      logger.error(
        `[useStreamingAgent] Failed to reconnect after ${MAX_RECONNECT_ATTEMPTS} attempts`
      );

      // Revalidate messages to get any that were persisted
      await revalidateMessages(sessionId);

      updateSessionState(sessionId, {
        streamState: "error",
        streamingMessage:
          "Connection lost. The response may have been saved. Please check your messages or try again.",
      });
    },
    [sessionId, updateSessionState, attemptReconnect, revalidateMessages]
  );

  const streamAgent = useCallback(
    async (payload: InvokeAgentPayload, file?: File) => {
      if (!sessionId) return;

      const controller = initiateStream(sessionId);
      const signal = controller.signal;
      reconnectAttemptsRef.current = 0;

      try {
        const sessionPayload = { ...payload, session_id: sessionId };
        const { taskId } = await createTask(sessionPayload, file);
        currentTaskIdRef.current = taskId;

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
          currentTaskIdRef.current = null;
        });

        es.onopen = () => {
          logger.debug(
            `EventSource connection opened for session ${sessionId}`
          );
          reconnectAttemptsRef.current = 0;
        };

        es.onmessage = (event) => {
          handleStreamMessage(event, sessionId, es);
        };

        es.onerror = (error) => {
          if (signal.aborted) {
            logger.debug("EventSource closed intentionally via abort.");
            return;
          }

          logger.error("EventSource failed:", error);
          es.close();

          // Attempt automatic reconnection
          handleDisconnection(taskId, signal);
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
      createTask,
      cancelTask,
      handleStreamMessage,
      handleDisconnection,
    ]
  );

  const stopStreaming = useCallback(async () => {
    if (sessionId) {
      stopStreamInStore(sessionId);
      currentTaskIdRef.current = null;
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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (uiActionThrottleRef.current) {
        clearTimeout(uiActionThrottleRef.current);
      }
    };
  }, []);

  /**
   * Reconnect to an existing task (e.g., after page refresh)
   */
  const reconnectToTask = useCallback(
    async (taskId: string) => {
      if (!sessionId) return false;

      const controller = initiateStream(sessionId);
      const signal = controller.signal;
      reconnectAttemptsRef.current = 0;
      currentTaskIdRef.current = taskId;

      logger.debug(`[useStreamingAgent] Reconnecting to task ${taskId}`);

      const success = await attemptReconnect(taskId, signal);
      
      if (!success) {
        currentTaskIdRef.current = null;
      }

      return success;
    },
    [sessionId, initiateStream, attemptReconnect]
  );

  return {
    state,
    streamingMessage,
    uiAction,
    streamAgent,
    stopStreaming,
    addMessage,
    reconnectToTask,
    currentTaskId: currentTaskIdRef.current,
  };
};
