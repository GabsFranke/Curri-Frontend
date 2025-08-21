"use client";

import React, { useMemo } from "react";
import useSWR from "swr";
import { SessionContext, SessionContextType } from "./SessionContext";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";
import { useChatStore, selectSessionMessages } from "@/store/chatStore";
import { fetcherChatMessages } from "@/lib/swrFetchers";
import { ChatMessage } from "../types/chat.types";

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

  const { data: apiMessages, isLoading: isLoadingMessagesSWR } = useSWR(
    sessionId ? `/api/v1/chat/sessions/${sessionId}` : null,
    fetcherChatMessages,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    }
  );

  const optimisticMessages = useChatStore((s) =>
    selectSessionMessages(s, sessionId || "")
  );

  const messages = useMemo(() => {
    const baseMessages = (apiMessages as ChatMessage[]) || [];
    const combined = [...baseMessages];
    const apiMessageIds = new Set(baseMessages.map((m) => m.id));

    optimisticMessages.forEach((msg: ChatMessage) => {
      if (!apiMessageIds.has(msg.id)) {
        combined.push(msg);
      }
    });

    if (streamingMessage) {
      combined.push({
        id: `streaming-agent-message`,
        role: "AGENT",
        content: streamingMessage,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: null,
      });
    }
    return combined;
  }, [apiMessages, optimisticMessages, streamingMessage]);

  const contextValue = useMemo<SessionContextType>(
    () => ({
      sessionId,
      messages,
      streamingMessage,
      uiAction,
      streamState: state,
      isLoadingMessages: isLoadingMessagesSWR,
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
      isLoadingMessagesSWR,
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
