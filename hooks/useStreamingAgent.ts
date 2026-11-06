import { useCallback, useRef, useEffect } from "react";
import { mutate } from "swr";
import { useChatStore, selectStreamState, STREAM_SUPERSEDED } from "@/store/chatStore";
import { selectUiAction, selectStreamingMessage } from "@/store/chat/selectors";
import type { InvokeAgentPayload, UiAction } from "@/lib/api";
import { chatRunActiveMessage, createStreamTicket, getActiveTaskForSession, getTaskStatus } from "@/lib/api";
import logger from "@/lib/logger";
import { useApiClient } from "./useApiClient";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { waitForOnline } from "./useNetworkStatus";
import {
  applyTurnEvents,
  parseSseId,
  type BlockDeltaData,
  type BlockEndData,
  type BlockStartData,
  type TurnEventInput,
} from "@/lib/chat/turnStream";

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
  | { event: "reasoning"; data: { text: string } }
  | { event: "block_start"; data: BlockStartData }
  | { event: "block_delta"; data: BlockDeltaData }
  | { event: "block_end"; data: BlockEndData }
  | { event: "ping"; data: Record<string, never> }
  | { event: "message"; data: ChatMessage }
  | { event: "ui_action"; data: UiAction }
  | { event: "end"; data: { status: string } }
  | { event: "error"; data: { message: string } };

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_BASE_DELAY = 1000;

/** A reconnect attempt: the stream is back, the task already ended, or it failed (try again). */
type ReconnectResult = "connected" | "finished" | "failed";

const RECONNECT_FAILED_NOTICE =
  "Connection lost. The response may have been saved. Please check your messages or try again.";

const INTERRUPTED_NOTICE =
  "Curri stopped because the server restarted. Your conversation is saved, so send a message to continue.";

export const useStreamingAgent = (sessionId: string | null) => {
  const { createTask, cancelTask } = useApiClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const currentTaskIdRef = useRef<string | null>(null);
  const reconnectAttemptsRef = useRef(0);
  // Set once the run's stream dropped or was rejoined after a reload: the server replays only its last
  // events then, so rows may be missing or doubled and the end of the run reads the saved list.
  const rejoinedRef = useRef(false);

  // Zustand store integration
  const initiateStream = useChatStore((state) => state.initiateStream);
  const updateSessionState = useChatStore((state) => state.updateSessionState);
  const addMessageToStore = useChatStore((state) => state.addMessage);
  const finalizeStream = useChatStore((state) => state.finalizeStream);
  const stopStreamInStore = useChatStore((state) => state.stopStream);
  const getSessionState = useChatStore((state) => state.getSessionState);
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

  /** Hands the UI actions still waiting in the throttle window to the store now (the run ended, or the chat unmounts). */
  const flushUiActions = useCallback(
    (sid: string) => {
      if (uiActionThrottleRef.current) {
        clearTimeout(uiActionThrottleRef.current);
        uiActionThrottleRef.current = null;
      }
      const actions = pendingUiActionsRef.current;
      pendingUiActionsRef.current = [];
      // A closed chat's actions go with it.
      if (!useChatStore.getState().sessions[sid]) return;
      actions.forEach((a) => enqueueUiAction(sid, a));
    },
    [enqueueUiAction]
  );

  // Tokens come far faster than the screen draws, several in one browser task. Each one as a store
  // update is a sync React commit; in one task the commits pile up with a Default-lane update still
  // pending (any MUI TextField leaves one) and React throws "Maximum update depth exceeded" at 50.
  // So tokens are gathered and handed to the store once per frame.
  const pendingTokensRef = useRef<{ sid: string; text: string } | null>(null);
  const tokenFrameRef = useRef<number | null>(null);

  /** Drops the gathered tokens (the run stopped or failed: its text is not kept). */
  const dropTokens = useCallback(() => {
    if (tokenFrameRef.current !== null) cancelAnimationFrame(tokenFrameRef.current);
    tokenFrameRef.current = null;
    pendingTokensRef.current = null;
  }, []);

  /** Hands the gathered tokens to the store now; anything that reads or ends the streamed text calls it first. */
  const flushTokens = useCallback(() => {
    const pending = pendingTokensRef.current;
    dropTokens();
    if (!pending) return;
    updateSessionState(pending.sid, {
      streamingMessage: (getSessionState(pending.sid).streamingMessage || "") + pending.text,
    });
  }, [dropTokens, updateSessionState, getSessionState]);

  // Thinking deltas are gathered per frame the same way, for the same reason.
  const pendingReasoningRef = useRef<{ sid: string; text: string } | null>(null);
  const reasoningFrameRef = useRef<number | null>(null);

  /** Drops the gathered thinking text (the run stopped or failed). */
  const dropReasoning = useCallback(() => {
    if (reasoningFrameRef.current !== null) cancelAnimationFrame(reasoningFrameRef.current);
    reasoningFrameRef.current = null;
    pendingReasoningRef.current = null;
  }, []);

  /** Hands the gathered thinking text to the store now. */
  const flushReasoning = useCallback(() => {
    const pending = pendingReasoningRef.current;
    dropReasoning();
    if (!pending) return;
    updateSessionState(pending.sid, {
      liveReasoning: (getSessionState(pending.sid).liveReasoning || "") + pending.text,
    });
  }, [dropReasoning, updateSessionState, getSessionState]);

  // The turn's element list is fed every event, in order, once per frame (block deltas come as fast as tokens).
  // The queue is applied whole before anything reads the store, so the order of the events never changes.
  const pendingTurnEventsRef = useRef<{ sid: string; events: TurnEventInput[] } | null>(null);
  const turnFrameRef = useRef<number | null>(null);

  /** Drops the queued events (the run stopped: the store finalizes the list itself). */
  const dropTurnEvents = useCallback(() => {
    if (turnFrameRef.current !== null) cancelAnimationFrame(turnFrameRef.current);
    turnFrameRef.current = null;
    pendingTurnEventsRef.current = null;
  }, []);

  /** Applies the queued events to the session's element list now. */
  const flushTurnEvents = useCallback(() => {
    const pending = pendingTurnEventsRef.current;
    dropTurnEvents();
    if (!pending || !useChatStore.getState().sessions[pending.sid]) return;
    const current = getSessionState(pending.sid).turnStream;
    const next = applyTurnEvents(current, pending.events);
    if (next !== current) updateSessionState(pending.sid, { turnStream: next });
  }, [dropTurnEvents, getSessionState, updateSessionState]);

  /** Queues one event for the element list; the frame (or the next flush) applies it. */
  const queueTurnEvent = useCallback(
    (sid: string, input: TurnEventInput) => {
      if (pendingTurnEventsRef.current && pendingTurnEventsRef.current.sid !== sid) flushTurnEvents();
      const pending = pendingTurnEventsRef.current ?? { sid, events: [] };
      pending.events.push(input);
      pendingTurnEventsRef.current = pending;
      if (turnFrameRef.current === null) {
        turnFrameRef.current = requestAnimationFrame(() => {
          turnFrameRef.current = null;
          flushTurnEvents();
        });
      }
    },
    [flushTurnEvents]
  );

  /**
   * Handle incoming stream messages
   */
  const handleStreamMessage = useCallback(
    (event: MessageEvent, sid: string, es: EventSource) => {
      try {
        const parsedData: StreamEvent = JSON.parse(event.data);

        if (parsedData.event !== "ping") {
          queueTurnEvent(sid, {
            id: parseSseId(event.lastEventId),
            event: parsedData.event,
            data: parsedData.data,
          });
          // These read or end the run right here: the list is current before they do.
          if (parsedData.event === "message" || parsedData.event === "end" || parsedData.event === "error") {
            flushTurnEvents();
          }
        }

        switch (parsedData.event) {
          case "message":
            const message = parsedData.data as ChatMessage;
            flushTokens();
            flushReasoning();
            addMessageToStore(sid, message);

            // The row that carries a model call's thinking now holds that text (a started Curri's rows are not the live ones).
            if (message.metadata?.reasoning && !message.metadata.parent_tool_call_id && getSessionState(sid).liveReasoning) {
              updateSessionState(sid, { liveReasoning: "" });
            }

            // The reply was already streamed as tokens: drop that text so the end does not add it again.
            if (message.role === "AGENT" && getSessionState(sid).streamingMessage) {
              updateSessionState(sid, { streamingMessage: "" });
            }

            if (message.role === "AGENT" && message.agent_type) {
              logger.debug(
                `[useStreamingAgent] Received AGENT message with agent_type: ${message.agent_type}`
              );
            }
            break;
          case "token":
            if (pendingTokensRef.current && pendingTokensRef.current.sid !== sid) flushTokens();
            pendingTokensRef.current = {
              sid,
              text: (pendingTokensRef.current?.text || "") + (parsedData.data.text || ""),
            };
            if (tokenFrameRef.current === null) {
              tokenFrameRef.current = requestAnimationFrame(() => {
                tokenFrameRef.current = null;
                flushTokens();
              });
            }
            break;
          case "reasoning":
            if (pendingReasoningRef.current && pendingReasoningRef.current.sid !== sid) flushReasoning();
            pendingReasoningRef.current = {
              sid,
              text: (pendingReasoningRef.current?.text || "") + (parsedData.data.text || ""),
            };
            if (reasoningFrameRef.current === null) {
              reasoningFrameRef.current = requestAnimationFrame(() => {
                reasoningFrameRef.current = null;
                flushReasoning();
              });
            }
            break;
          case "ui_action":
            throttledEnqueueUiAction(sid, parsedData.data as UiAction);
            break;
          case "end": {
            flushTokens();
            flushReasoning();
            flushUiActions(sid);
            // Every row was saved before the end. A run that never dropped showed all of them live, so
            // nothing is fetched (a fetch would only swap equal rows). After a drop the saved list is
            // read and replaces the live rows, so no row is missing or doubled.
            const rejoined = rejoinedRef.current;
            rejoinedRef.current = false;
            const run = getSessionState(sid).abortController;
            if (!rejoined) finalizeStream(sid);
            es.close();
            updateSessionState(sid, { streamState: "closed", liveReasoning: "" });

            currentTaskIdRef.current = null;
            mutate("/api/v1/chat/sessions");

            if (rejoined) {
              // The streamed text stays on screen until the saved reply replaces it, so there is no gap.
              void revalidateMessages(sid).then((fetched) => {
                if (getSessionState(sid).abortController !== run) return; // a newer run owns the chat now
                if (fetched) updateSessionState(sid, { streamingMessage: "" });
                else finalizeStream(sid); // the list could not be read: keep what streamed
              });
            }
            break;
          }
          case "error":
            logger.error("Stream error event received:", parsedData.data);
            dropTokens();
            dropReasoning();
            es.close();
            updateSessionState(sid, {
              streamState: "error",
              streamingMessage: "",
              liveReasoning: "",
              streamNotice:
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
      revalidateMessages,
      throttledEnqueueUiAction,
      flushUiActions,
      flushTokens,
      dropTokens,
      flushReasoning,
      dropReasoning,
      queueTurnEvent,
      flushTurnEvents,
    ]
  );

  /**
   * Ends the run's stream when its signal aborts (Stop, the chat closed) and
   * cancels its task. A newer stream that replaced it leaves the task alone.
   */
  const cancelOnAbort = useCallback(
    (taskId: string, signal: AbortSignal) => {
      signal.addEventListener(
        "abort",
        () => {
          dropTokens();
          dropReasoning();
          dropTurnEvents();
          eventSourceRef.current?.close();
          if (currentTaskIdRef.current === taskId) currentTaskIdRef.current = null;
          if (signal.reason === STREAM_SUPERSEDED) return;
          cancelTask(taskId).catch((err) =>
            logger.error(`Failed to cancel task ${taskId}`, err)
          );
          logger.debug(`Stream aborted for session ${sessionId}`);
        },
        { once: true }
      );
    },
    [cancelTask, sessionId, dropTokens, dropReasoning, dropTurnEvents]
  );

  // attemptReconnect and handleDisconnection call each other (a reconnected stream can drop again).
  const handleDisconnectionRef = useRef<
    ((taskId: string, signal: AbortSignal) => Promise<void>) | null
  >(null);

  /**
   * Attempt to reconnect to an existing task stream
   */
  const attemptReconnect = useCallback(
    async (taskId: string, signal: AbortSignal): Promise<ReconnectResult> => {
      if (!sessionId || signal.aborted) return "failed";

      try {
        // Check if task is still active
        const taskStatus = await getTaskStatus(taskId);
        if (signal.aborted) return "failed";
        if (!taskStatus.canReconnect) {
          logger.debug(
            `[useStreamingAgent] Task ${taskId} no longer reconnectable (status: ${taskStatus.status})`
          );
          // Revalidate messages to get final state
          await revalidateMessages(sessionId);
          if (taskStatus.status === "interrupted") {
            // A restart ended the run: the user is told, not left with a silent chat.
            updateSessionState(sessionId, { streamState: "interrupted", streamNotice: INTERRUPTED_NOTICE });
            return "finished";
          }
          updateSessionState(sessionId, { streamState: "idle", streamNotice: "" });
          return "finished";
        }

        const ticket = await createStreamTicket(taskId);
        if (signal.aborted) return "failed";

        // Close existing EventSource
        eventSourceRef.current?.close();

        // Events already received are applied first, then the server replays only what came after the last one.
        flushTurnEvents();
        const after = getSessionState(sessionId).turnStream.lastSeq;
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
        const url =
          `${apiUrl}/api/v1/agent/tasks/${taskId}/stream/${encodeURIComponent(ticket)}` +
          (after > 0 ? `?after=${after}` : "");

        logger.debug(`[useStreamingAgent] Reconnecting to task ${taskId}`);
        updateSessionState(sessionId, { streamState: "reconnecting" });

        const es = new EventSource(url, { withCredentials: true });
        eventSourceRef.current = es;

        return await new Promise<ReconnectResult>((resolve) => {
          let opened = false;
          const timeout = setTimeout(() => {
            if (!opened) {
              es.close();
              resolve("failed");
            }
          }, 10000);
          signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timeout);
              if (!opened) resolve("failed");
            },
            { once: true }
          );

          es.onopen = () => {
            opened = true;
            clearTimeout(timeout);
            logger.debug(`[useStreamingAgent] Reconnected to task ${taskId}`);
            // The notice about the dropped connection goes once the stream is back.
            updateSessionState(sessionId, { streamState: "streaming", streamNotice: "" });
            reconnectAttemptsRef.current = 0;
            resolve("connected");
          };

          es.onmessage = (event) => {
            handleStreamMessage(event, sessionId, es);
          };

          es.onerror = () => {
            clearTimeout(timeout);
            es.close();
            if (!opened) {
              resolve("failed");
              return;
            }
            // The reconnected stream dropped later: reconnect again, as the first stream does.
            if (!signal.aborted) void handleDisconnectionRef.current?.(taskId, signal);
          };
        });
      } catch (error) {
        logger.error(
          `[useStreamingAgent] Reconnection attempt failed:`,
          error
        );
        return "failed";
      }
    },
    [sessionId, updateSessionState, getSessionState, revalidateMessages, handleStreamMessage, flushTurnEvents]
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
      rejoinedRef.current = true;

      // Check if we're offline
      if (!navigator.onLine) {
        updateSessionState(sessionId, {
          streamState: "disconnected",
          streamNotice: "Connection lost. Waiting for network to reconnect...",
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

        // The wait before a retry reads as reconnecting, not live.
        updateSessionState(sessionId, { streamState: "reconnecting" });
        await new Promise((resolve) => setTimeout(resolve, delay));

        if (signal.aborted) return;

        const result = await attemptReconnect(taskId, signal);
        if (result !== "failed") {
          return;
        }
      }
      if (signal.aborted) return;

      // All reconnection attempts failed
      logger.error(
        `[useStreamingAgent] Failed to reconnect after ${MAX_RECONNECT_ATTEMPTS} attempts`
      );

      // Revalidate messages to get any that were persisted
      await revalidateMessages(sessionId);
      if (signal.aborted) return;

      updateSessionState(sessionId, {
        streamState: "error",
        streamNotice: RECONNECT_FAILED_NOTICE,
      });
    },
    [sessionId, updateSessionState, attemptReconnect, revalidateMessages]
  );
  handleDisconnectionRef.current = handleDisconnection;

  const reconnectToTaskRef = useRef<((taskId: string) => Promise<boolean>) | null>(null);

  /**
   * The server refused a new run: the chat already has one (another tab or device). The server's
   * words stay as the notice, and the running task is joined so the user watches it.
   */
  const joinRunningTask = useCallback(
    async (sid: string, notice: string) => {
      updateSessionState(sid, { streamState: "idle", streamNotice: notice });
      let joined = false;
      try {
        const task = await getActiveTaskForSession(sid);
        if (task?.canReconnect) joined = (await reconnectToTaskRef.current?.(task.taskId)) ?? false;
      } catch (error) {
        logger.error("Could not join the run already working on this chat:", error);
      }
      // Joining clears the notice and a failed join says the connection was lost: the server's words win.
      updateSessionState(sid, joined ? { streamNotice: notice } : { streamState: "idle", streamNotice: notice });
    },
    [updateSessionState]
  );

  /** Starts a run. Resolves true when the server refused it because the chat already has one. */
  const streamAgent = useCallback(
    async (payload: InvokeAgentPayload, file?: File, files?: File[]): Promise<boolean> => {
      if (!sessionId) return false;

      const controller = initiateStream(sessionId);
      const signal = controller.signal;
      reconnectAttemptsRef.current = 0;
      rejoinedRef.current = false;

      try {
        const sessionPayload = { ...payload, session_id: sessionId };
        const { taskId } = await createTask(sessionPayload, file, files);
        if (signal.aborted) {
          // Stopped while the task was being created: it must not run on.
          if (signal.reason !== STREAM_SUPERSEDED) {
            cancelTask(taskId).catch((err) =>
              logger.error(`Failed to cancel task ${taskId}`, err)
            );
          }
          return false;
        }
        currentTaskIdRef.current = taskId;
        cancelOnAbort(taskId, signal);

        mutate("/api/v1/chat/sessions");

        updateSessionState(sessionId, {
          streamingMessage: "",
          uiAction: null,
        });

        const ticket = await createStreamTicket(taskId);
        if (signal.aborted) return false;

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
        const url = `${apiUrl}/api/v1/agent/tasks/${taskId}/stream/${encodeURIComponent(
          ticket
        )}`;

        const es = new EventSource(url, { withCredentials: true });
        eventSourceRef.current = es;
        updateSessionState(sessionId, { streamState: "streaming" });

        logger.debug(`EventSource created for task ${taskId}`);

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
        return false;
      } catch (error) {
        const runActive = chatRunActiveMessage(error);
        if (runActive !== null) {
          // Not awaited: the caller gives the typed text back at once, while the join goes on.
          if (!signal.aborted) void joinRunningTask(sessionId, runActive);
          return true;
        }
        logger.error("Failed to start streaming agent:", error);
        if (signal.aborted) return false;
        updateSessionState(sessionId, {
          streamState: "error",
          streamNotice:
            "Failed to connect to the server. Please check your connection and try again.",
        });
        return false;
      }
    },
    [
      sessionId,
      initiateStream,
      updateSessionState,
      createTask,
      cancelTask,
      cancelOnAbort,
      handleStreamMessage,
      handleDisconnection,
      joinRunningTask,
    ]
  );

  /** Stops the run; true when there was one to stop. */
  const stopStreaming = useCallback(async () => {
    if (!sessionId) return false;
    const stopped = stopStreamInStore(sessionId);
    currentTaskIdRef.current = null;
    return stopped;
  }, [sessionId, stopStreamInStore]);

  const addMessage = useCallback(
    (message: ChatMessage) => {
      if (sessionId) {
        addMessageToStore(sessionId, message);
      }
    },
    [sessionId, addMessageToStore]
  );

  // Cleanup on unmount: the stream closes; UI actions it already sent still reach the store.
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      dropTokens();
      dropReasoning();
      dropTurnEvents();
      if (sessionId) flushUiActions(sessionId);
    };
  }, [sessionId, flushUiActions, dropTokens, dropReasoning, dropTurnEvents]);

  /**
   * Reconnect to an existing task (e.g., after page refresh)
   */
  const reconnectToTask = useCallback(
    async (taskId: string) => {
      if (!sessionId) return false;

      const controller = initiateStream(sessionId);
      const signal = controller.signal;
      reconnectAttemptsRef.current = 0;
      rejoinedRef.current = true;
      currentTaskIdRef.current = taskId;
      cancelOnAbort(taskId, signal);

      logger.debug(`[useStreamingAgent] Reconnecting to task ${taskId}`);

      const result = await attemptReconnect(taskId, signal);

      if (result !== "connected") {
        currentTaskIdRef.current = null;
      }
      if (result === "failed" && !signal.aborted) {
        updateSessionState(sessionId, {
          streamState: "error",
          streamNotice: RECONNECT_FAILED_NOTICE,
        });
      }

      return result === "connected";
    },
    [sessionId, initiateStream, attemptReconnect, cancelOnAbort, updateSessionState]
  );

  reconnectToTaskRef.current = reconnectToTask;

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
