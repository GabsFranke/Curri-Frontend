"use client";

import { createContext, useContext } from "react";
import { ChatMessage } from "../types/chat.types";
import { InvokeAgentPayload, UiAction } from "@/lib/apiClient";
import { StreamingAgentState } from "@/hooks/useStreamingAgent";

export interface SessionContextType {
  sessionId: string | null;
  messages: ChatMessage[];
  streamingMessage: string;
  uiAction: UiAction | null;
  streamState: StreamingAgentState;
  isLoadingMessages: boolean;
  /** Starts a run. Resolves true when the server refused it because the chat already has one. */
  streamAgent: (payload: InvokeAgentPayload, file?: File, files?: File[]) => Promise<boolean>;
  /** Stops the run; true when there was one to stop. */
  stopStreaming: () => Promise<boolean>;
  addMessage: (message: ChatMessage) => void;
}

export const SessionContext = createContext<SessionContextType | undefined>(
  undefined
);

export const useSessionContext = () => {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSessionContext must be used within a SessionProvider");
  }
  return context;
};
