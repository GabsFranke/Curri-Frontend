"use client";

import React, { useMemo, useEffect, useState } from "react";
import { SessionContext, SessionContextType } from "./SessionContext";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";
import { useChatStore, selectCombinedMessages } from "@/store/chatStore";
import { fetcherChatMessages } from "@/lib/swrFetchers";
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

  const { setMessages } = useChatStore();
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  useEffect(() => {
    const fetchAndHydrateMessages = async () => {
      if (sessionId) {
        setIsLoadingMessages(true);
        try {
          const fetchedMessages = await fetcherChatMessages(
            `/api/v1/chat/sessions/${sessionId}`
          );
          setMessages(sessionId, fetchedMessages as ChatMessage[]);
        } catch (error) {
          logger.error("Failed to fetch and hydrate messages:", error);
          // Optionally, handle the error state in the UI
        } finally {
          setIsLoadingMessages(false);
        }
      }
    };

    fetchAndHydrateMessages();
  }, [sessionId, setMessages]);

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
