import { useCallback, useEffect, useRef, useState } from "react";
import { useChatStore } from "@/store/chatStore";
import { useNetworkStatus, waitForOnline } from "./useNetworkStatus";
import { useVisibilityChange } from "./useVisibilityChange";
import {
  getActiveTaskForSession,
  getTaskStatus,
  getAuthToken,
} from "@/lib/api";
import logger from "@/lib/logger";

interface ReconnectionState {
  isReconnecting: boolean;
  reconnectAttempts: number;
  lastError: string | null;
  activeTaskId: string | null;
}

interface UseStreamReconnectionOptions {
  sessionId: string | null;
  maxReconnectAttempts?: number;
  reconnectDelayMs?: number;
  onReconnected?: (taskId: string) => void;
  onReconnectFailed?: (error: string) => void;
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_RECONNECT_DELAY = 1000;

/**
 * Hook to handle stream reconnection after various disconnection scenarios:
 * - Page refresh
 * - Network disconnection/reconnection
 * - Tab visibility changes (backgrounded/foregrounded)
 * - Token expiry
 */
export const useStreamReconnection = ({
  sessionId,
  maxReconnectAttempts = DEFAULT_MAX_ATTEMPTS,
  reconnectDelayMs = DEFAULT_RECONNECT_DELAY,
  onReconnected,
  onReconnectFailed,
}: UseStreamReconnectionOptions) => {
  const [state, setState] = useState<ReconnectionState>({
    isReconnecting: false,
    reconnectAttempts: 0,
    lastError: null,
    activeTaskId: null,
  });

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Store actions
  const updateSessionState = useChatStore((s) => s.updateSessionState);
  const getSessionState = useChatStore((s) => s.getSessionState);
  const revalidateMessages = useChatStore((s) => s.revalidateMessages);

  // Network and visibility hooks
  const { isOnline, wasOffline, clearWasOffline } = useNetworkStatus();
  const { isVisible, wasHidden, hiddenDuration, clearWasHidden } =
    useVisibilityChange();

  /**
   * Check if there's an active task for the session that we can reconnect to
   */
  const checkForActiveTask = useCallback(async (): Promise<string | null> => {
    if (!sessionId) return null;

    try {
      const activeTask = await getActiveTaskForSession(sessionId);
      if (activeTask?.canReconnect) {
        logger.debug(
          `[useStreamReconnection] Found active task ${activeTask.taskId} for session ${sessionId}`
        );
        return activeTask.taskId;
      }
    } catch (error) {
      logger.debug(
        `[useStreamReconnection] No active task found for session ${sessionId}:`,
        error
      );
    }
    return null;
  }, [sessionId]);

  /**
   * Attempt to reconnect to an active task's stream
   */
  const reconnectToStream = useCallback(
    async (taskId: string): Promise<boolean> => {
      if (!sessionId) return false;

      try {
        // Verify task is still active
        const taskStatus = await getTaskStatus(taskId);
        if (!taskStatus.canReconnect) {
          logger.debug(
            `[useStreamReconnection] Task ${taskId} is no longer reconnectable (status: ${taskStatus.status})`
          );
          return false;
        }

        // Get fresh auth token
        const token = await getAuthToken();
        if (!token) {
          throw new Error("Could not retrieve auth token for reconnection");
        }

        // Close existing EventSource if any
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
        const url = `${apiUrl}/api/v1/agent/tasks/${taskId}/stream/${encodeURIComponent(token)}`;

        logger.debug(
          `[useStreamReconnection] Reconnecting to stream for task ${taskId}`
        );

        const es = new EventSource(url);
        eventSourceRef.current = es;

        updateSessionState(sessionId, { streamState: "reconnecting" });

        return new Promise((resolve) => {
          es.onopen = () => {
            logger.debug(
              `[useStreamReconnection] Successfully reconnected to task ${taskId}`
            );
            updateSessionState(sessionId, { streamState: "streaming" });
            setState((prev) => ({
              ...prev,
              isReconnecting: false,
              reconnectAttempts: 0,
              lastError: null,
              activeTaskId: taskId,
            }));
            onReconnected?.(taskId);
            resolve(true);
          };

          es.onmessage = (event) => {
            try {
              const parsedData = JSON.parse(event.data);

              switch (parsedData.event) {
                case "token":
                  updateSessionState(sessionId, {
                    streamingMessage:
                      (getSessionState(sessionId).streamingMessage || "") +
                      (parsedData.data.text || ""),
                  });
                  break;
                case "end":
                  es.close();
                  updateSessionState(sessionId, { streamState: "closed" });
                  setState((prev) => ({ ...prev, activeTaskId: null }));
                  break;
                case "error":
                  logger.error(
                    "[useStreamReconnection] Stream error event:",
                    parsedData.data
                  );
                  es.close();
                  updateSessionState(sessionId, {
                    streamState: "error",
                    streamingMessage:
                      parsedData.data.message || "An error occurred",
                  });
                  break;
              }
            } catch (error) {
              logger.error(
                "[useStreamReconnection] Failed to parse stream event:",
                error
              );
            }
          };

          es.onerror = () => {
            logger.error(
              `[useStreamReconnection] EventSource error during reconnection`
            );
            es.close();
            resolve(false);
          };

          // Timeout for connection attempt
          setTimeout(() => {
            if (es.readyState !== EventSource.OPEN) {
              es.close();
              resolve(false);
            }
          }, 10000); // 10 second timeout
        });
      } catch (error) {
        logger.error(
          `[useStreamReconnection] Failed to reconnect to task ${taskId}:`,
          error
        );
        return false;
      }
    },
    [
      sessionId,
      updateSessionState,
      getSessionState,
      onReconnected,
    ]
  );

  /**
   * Main reconnection attempt logic with retry
   */
  const attemptReconnection = useCallback(async () => {
    if (!sessionId || state.isReconnecting) return;

    setState((prev) => ({
      ...prev,
      isReconnecting: true,
      lastError: null,
    }));

    updateSessionState(sessionId, { streamState: "reconnecting" });

    // First, check if there's an active task
    const taskId = await checkForActiveTask();

    if (!taskId) {
      // No active task - just revalidate messages and reset state
      logger.debug(
        `[useStreamReconnection] No active task for session ${sessionId}, revalidating messages`
      );
      await revalidateMessages(sessionId);
      updateSessionState(sessionId, { streamState: "idle" });
      setState((prev) => ({
        ...prev,
        isReconnecting: false,
        activeTaskId: null,
      }));
      return;
    }

    // Attempt to reconnect with retries
    let attempts = 0;
    while (attempts < maxReconnectAttempts) {
      attempts++;
      setState((prev) => ({ ...prev, reconnectAttempts: attempts }));

      logger.debug(
        `[useStreamReconnection] Reconnection attempt ${attempts}/${maxReconnectAttempts}`
      );

      const success = await reconnectToStream(taskId);
      if (success) {
        return;
      }

      // Wait before next attempt (exponential backoff)
      if (attempts < maxReconnectAttempts) {
        const delay = reconnectDelayMs * Math.pow(2, attempts - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    // All attempts failed
    const errorMsg = `Failed to reconnect after ${maxReconnectAttempts} attempts`;
    logger.error(`[useStreamReconnection] ${errorMsg}`);

    setState((prev) => ({
      ...prev,
      isReconnecting: false,
      lastError: errorMsg,
    }));

    updateSessionState(sessionId, {
      streamState: "error",
      streamingMessage:
        "Connection lost. The agent may still be processing. Please refresh to see the latest messages.",
    });

    onReconnectFailed?.(errorMsg);
  }, [
    sessionId,
    state.isReconnecting,
    maxReconnectAttempts,
    reconnectDelayMs,
    checkForActiveTask,
    reconnectToStream,
    revalidateMessages,
    updateSessionState,
    onReconnectFailed,
  ]);

  /**
   * Handle network reconnection
   */
  useEffect(() => {
    if (!sessionId) return;

    const sessionState = getSessionState(sessionId);

    // If we just came back online and were in a disconnected state
    if (
      isOnline &&
      wasOffline &&
      sessionState.streamState === "disconnected"
    ) {
      logger.debug(
        "[useStreamReconnection] Network restored, attempting reconnection"
      );
      clearWasOffline();
      attemptReconnection();
    }
  }, [
    isOnline,
    wasOffline,
    sessionId,
    getSessionState,
    clearWasOffline,
    attemptReconnection,
  ]);

  /**
   * Handle tab visibility change
   */
  useEffect(() => {
    if (!sessionId) return;

    const sessionState = getSessionState(sessionId);

    // If tab became visible after being hidden for more than 5 seconds
    // and we're in a potentially stale state
    if (isVisible && wasHidden && hiddenDuration && hiddenDuration > 5000) {
      logger.debug(
        `[useStreamReconnection] Tab visible after ${hiddenDuration}ms, checking for updates`
      );
      clearWasHidden();

      // If we were streaming, check if we need to reconnect
      if (
        sessionState.streamState === "streaming" ||
        sessionState.streamState === "connecting"
      ) {
        attemptReconnection();
      } else {
        // Just revalidate messages to get any updates
        revalidateMessages(sessionId);
      }
    }
  }, [
    isVisible,
    wasHidden,
    hiddenDuration,
    sessionId,
    getSessionState,
    clearWasHidden,
    attemptReconnection,
    revalidateMessages,
  ]);

  /**
   * Check for active task on mount (handles page refresh scenario)
   */
  useEffect(() => {
    if (!sessionId) return;

    const checkOnMount = async () => {
      const sessionState = getSessionState(sessionId);

      // Only check if we're in an idle state (fresh mount) or if messages exist but no stream
      if (
        sessionState.streamState === "idle" &&
        sessionState.messages.length > 0
      ) {
        const taskId = await checkForActiveTask();
        if (taskId) {
          logger.debug(
            `[useStreamReconnection] Found active task ${taskId} on mount, attempting reconnection`
          );
          
          // Get the abort controller from the session state
          const controller = sessionState.abortController;
          if (controller && !controller.signal.aborted) {
            // Use the existing abort controller's signal
            const success = await reconnectToStream(taskId);
            if (!success) {
              // If reconnection failed, revalidate messages
              await revalidateMessages(sessionId);
              updateSessionState(sessionId, { streamState: "idle" });
            }
          } else {
            // No valid abort controller, just revalidate messages
            await revalidateMessages(sessionId);
            updateSessionState(sessionId, { streamState: "idle" });
          }
        }
      }
    };

    // Small delay to allow other initialization to complete
    const timeout = setTimeout(checkOnMount, 500);
    return () => clearTimeout(timeout);
  }, [
    sessionId,
    getSessionState,
    checkForActiveTask,
    reconnectToStream,
    revalidateMessages,
    updateSessionState,
  ]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    const timeoutId = reconnectTimeoutRef.current;
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, []);

  /**
   * Handle network going offline while streaming
   */
  const handleDisconnect = useCallback(async () => {
    if (!sessionId) return;

    const sessionState = getSessionState(sessionId);

    if (
      sessionState.streamState === "streaming" ||
      sessionState.streamState === "connecting"
    ) {
      logger.debug(
        "[useStreamReconnection] Detected disconnect during streaming"
      );

      updateSessionState(sessionId, {
        streamState: "disconnected",
      });

      // If offline, wait for online then reconnect
      if (!navigator.onLine) {
        await waitForOnline();
        attemptReconnection();
      } else {
        // Online but disconnected - try immediate reconnection
        attemptReconnection();
      }
    }
  }, [sessionId, getSessionState, updateSessionState, attemptReconnection]);

  return {
    ...state,
    attemptReconnection,
    handleDisconnect,
    checkForActiveTask,
    isOnline,
  };
};

export default useStreamReconnection;
