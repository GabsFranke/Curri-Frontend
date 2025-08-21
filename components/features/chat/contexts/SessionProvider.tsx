"use client";

import React, { useMemo, useCallback } from "react";
import { SessionContext, SessionContextType } from "./SessionContext";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";
import {
  useChatStore,
  selectCombinedMessages,
  ChatStoreState,
  ChatStoreActions,
} from "@/store/chatStore";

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

  const selectMessages = useCallback(
    (s: ChatStoreState & ChatStoreActions) =>
      selectCombinedMessages(s, sessionId || ""),
    [sessionId]
  );
  const messages = useChatStore(selectMessages);

  const contextValue = useMemo<SessionContextType>(
    () => ({
      sessionId,
      messages,
      streamingMessage,
      uiAction,
      streamState: state,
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
