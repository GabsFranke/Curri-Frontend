"use client";

import React, { useMemo, useEffect, useState } from "react";
import { SessionContext, SessionContextType } from "./SessionContext";
import { useSession } from "@/hooks/useSession";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";
import { useChatStore, selectCombinedMessages } from "@/store/chatStore";
import { fetcherChatMessages } from "@/lib/swrFetchers";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { ChatMessage } from "../types/chat.types";
import logger from "@/lib/logger";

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
  } = useStreamingAgent(sessionId);

  const { sessions: existingSessions } = useSession();
  const { setFetchedMessages } = useChatStore();
  const { getInitialMessage } = useChatSessionStore();
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  useEffect(() => {
    const fetchAndHydrateMessages = async () => {
      if (!sessionId) return;

      const initialMessage = getInitialMessage(sessionId);
      if (initialMessage) {
        // This is a new session with an initial message.
        // The optimistic message is already in chatStore, so we don't need to do anything else.
        // DON'T consume the initial message here - let ChatInterface handle it
        logger.debug("Session has initial message, skipping message fetch", { sessionId });
        return;
      }

      const isExistingSession = existingSessions.some(
        (s) => s.id === sessionId
      );
      if (isExistingSession) {
        setIsLoadingMessages(true);
        try {
          const fetchedMessages = await fetcherChatMessages(
            `/api/v1/chat/sessions/${sessionId}`
          );
          // Use setFetchedMessages to properly merge with optimistic messages
          setFetchedMessages(sessionId, fetchedMessages as ChatMessage[]);
          logger.debug("Fetched messages for existing session", { 
            sessionId, 
            fetchedCount: fetchedMessages?.length || 0 
          });
        } catch (error) {
          logger.error("Failed to fetch and hydrate messages:", error);
        } finally {
          setIsLoadingMessages(false);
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
    setFetchedMessages,
    existingSessions,
    getInitialMessage,
  ]);

  const messages = useChatStore((state) =>
    selectCombinedMessages(state, sessionId || "")
  );
  
  // Debug logging to track message changes
  useEffect(() => {
    if (sessionId) {
      logger.debug("SessionProvider messages updated", {
        sessionId,
        messageCount: messages.length,
        messages: messages.map(m => ({ 
          id: m.id, 
          role: m.role, 
          content: typeof m.content === 'string' ? m.content.substring(0, 50) : JSON.stringify(m.content).substring(0, 50)
        }))
      });
    }
  }, [sessionId, messages]);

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
