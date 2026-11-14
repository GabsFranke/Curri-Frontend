import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore, type SessionState, type StreamingAgentState } from "@/store/chatStore";
import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { runActivity } from "@/components/dashboard/chat/components/turn/turnModel";

const NO_MESSAGES: ChatMessage[] = [];

export interface CurriRunStatus {
  /** Curri is working on the focused chat session. */
  isRunning: boolean;
  /** What Curri does now, as the running turn's work line says it (null while idle). */
  label: string | null;
}

/** Curri is working in a session with this stream state. */
export const isRunningState = (streamState: StreamingAgentState | undefined) =>
  streamState === "connecting" || streamState === "streaming" || streamState === "reconnecting";

/** The session's run goes on: running, or disconnected and about to reconnect. */
export const isRunAlive = (streamState: StreamingAgentState | undefined) =>
  isRunningState(streamState) || streamState === "disconnected";

/**
 * How a session's run ended: "done" when the stream closed by itself, "stopped"
 * when the user stopped it (its abort controller is aborted), "failed" on an error
 * or an interruption; null while it runs or before it starts. A run without an
 * abort controller (one this page did not start) that closed ended by itself.
 */
export const runOutcome = (session: SessionState | undefined): "done" | "stopped" | "failed" | null => {
  if (!session || isRunAlive(session.streamState) || session.streamState === "idle") return null;
  if (session.streamState !== "closed") return "failed";
  return session.abortController?.signal.aborted ? "stopped" : "done";
};

/** The focused chat session's run state, for the top bar while the chat is closed. */
export function useCurriRunStatus(): CurriRunStatus {
  const t = useTranslations("chat");
  const focusedSessionId = useChatSessionStore((state) => state.focusedSessionId);
  const streamState = useChatStore((state) => (focusedSessionId ? state.sessions[focusedSessionId]?.streamState : undefined)) ?? "idle";
  const isRunning = isRunningState(streamState);
  const messages = useChatStore((state) => (focusedSessionId ? state.sessions[focusedSessionId]?.messages : undefined)) ?? NO_MESSAGES;
  const label = useMemo(() => (isRunning ? runActivity(messages, t) : null), [isRunning, messages, t]);

  return { isRunning, label };
}
