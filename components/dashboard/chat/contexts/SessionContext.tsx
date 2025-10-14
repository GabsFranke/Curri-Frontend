"use client";

import { createContext, useContext } from "react";
import { ChatMessage } from "../types/chat.types";
import { InvokeAgentPayload, UiAction } from "@/lib/apiClient";

export interface SessionContextType {
  sessionId: string | null;
  messages: ChatMessage[];
  streamingMessage: string;
  uiAction: UiAction | null;
  streamState: "idle" | "connecting" | "streaming" | "error" | "closed";
  isLoadingMessages: boolean;
  streamAgent: (payload: InvokeAgentPayload, file?: File) => Promise<void>;
  stopStreaming: () => Promise<void>;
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
