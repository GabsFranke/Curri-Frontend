"use client";

import React, { useMemo, useEffect, useState, useRef } from "react";
import { SessionContext, SessionContextType } from "./SessionContext";
import { useSession } from "@/hooks/useSession";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";
import { useChatStore, selectCombinedMessages } from "@/store/chatStore";
import { fetcherChatMessages } from "@/lib/swrFetchers";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { ChatMessage } from "../types/chat.types";
import logger from "@/lib/logger";
import { getActiveTaskForSession } from "@/lib/api";

interface SessionProviderProps {
  sessionId: string | null;
  children: React.ReactNode;
}

export const SessionProvider: React.FC<SessionProviderProps> = ({
  sessionId,
  children,
}) => {
  const {
    state,
    streamingMessage,
    uiAction,
    streamAgent,
    stopStreaming,
    addMessage,
    reconnectToTask,
  } = useStreamingAgent(sessionId);

  const { sessions: existingSessions, isLoading: isLoadingSessions } =
    useSession();
  const { setFetchedMessages, getSessionState, updateActiveAgentFromMessages } =
    useChatStore();
  const { getInitialMessage } = useChatSessionStore();
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const hasAttemptedReconnect = useRef(false);

  // Check for active task and reconnect on mount
  useEffect(() => {
    const checkAndReconnect = async () => {
      if (!sessionId || hasAttemptedReconnect.current || isLoadingSessions) return;

      hasAttemptedReconnect.current = true;

      try {
        // Check if there's an active task for this session
        const activeTask = await getActiveTaskForSession(sessionId);
        
        if (activeTask?.canReconnect) {
          logger.debug(
            `[SessionProvider] Found active task ${activeTask.taskId} for session ${sessionId}, initiating reconnection`
          );

          // Trigger reconnection
          await reconnectToTask(activeTask.taskId);
        } else {
          logger.debug(
            `[SessionProvider] No active task found for session ${sessionId}`
          );
        }
      } catch (error) {
        logger.debug(
          `[SessionProvider] Error checking for active task:`,
          error
        );
      }
    };

    checkAndReconnect();
  }, [sessionId, isLoadingSessions, reconnectToTask]);

  useEffect(() => {
    const fetchAndHydrateMessages = async () => {
      if (!sessionId) return;

      // Wait for sessions to load before deciding whether to fetch messages
      if (isLoadingSessions) {
        logger.debug("Waiting for sessions to load before fetching messages", {
          sessionId,
        });
        return;
      }

      const sessionState = getSessionState(sessionId);

      // Check if this is an existing session on the server
      const isExistingSession = existingSessions.some(
        (s) => s.id === sessionId
      );

      if (isExistingSession) {
        // For existing sessions, always fetch if we don't have messages in store
        // This handles both initial load and page refresh scenarios
        if (sessionState.messages.length === 0) {
          setIsLoadingMessages(true);
          try {
            const fetchedMessages = await fetcherChatMessages(
              `/api/v1/chat/sessions/${sessionId}`
            );
            // Use setFetchedMessages to properly merge with optimistic messages
            setFetchedMessages(sessionId, fetchedMessages as ChatMessage[]);
            // Update the active agent based on the fetched messages
            updateActiveAgentFromMessages(sessionId);
            logger.debug("Fetched messages for existing session", {
              sessionId,
              fetchedCount: fetchedMessages?.length || 0,
            });
          } catch (error) {
            logger.error("Failed to fetch and hydrate messages:", error);
          } finally {
            setIsLoadingMessages(false);
          }
        } else {
          logger.debug("Session already has messages in store, skipping fetch", {
            sessionId,
            messageCount: sessionState.messages.length,
          });
        }
      } else {
        // This is a new session (not in existingSessions list)
        // Don't fetch messages from API as the session doesn't exist yet
        // The optimistic messages should already be in the chatStore
        logger.debug("New session detected, skipping API fetch", { sessionId });
      }
    };

    fetchAndHydrateMessages();
  }, [
    sessionId,
    existingSessions,
    isLoadingSessions,
    setFetchedMessages,
    getInitialMessage,
    getSessionState,
    updateActiveAgentFromMessages,
  ]);

  const messages = useChatStore((state) =>
    selectCombinedMessages(state, sessionId || "")
  );

  const contextValue = useMemo<SessionContextType>(
    () => ({
      sessionId,
      messages,
      streamingMessage,
      uiAction,
      streamState: state,
      isLoadingMessages,
      streamAgent,
      stopStreaming,
      addMessage,
    }),
    [
      sessionId,
      messages,
      streamingMessage,
      uiAction,
      state,
      isLoadingMessages,
      streamAgent,
      stopStreaming,
      addMessage,
    ]
  );

  return (
    <SessionContext.Provider value={contextValue}>
      {children}
    </SessionContext.Provider>
  );
};
