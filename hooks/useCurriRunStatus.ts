import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { useChatStatus } from "./useChatStatus";

const NO_MESSAGES: ChatMessage[] = [];

export interface CurriRunStatus {
  /** Curri is working on the focused chat session. */
  isRunning: boolean;
  /** The current step, as the chat's status bar shows it (null while idle). */
  label: string | null;
}

/** The focused chat session's run state, for the top bar while the chat is closed. */
export function useCurriRunStatus(): CurriRunStatus {
  const focusedSessionId = useChatSessionStore((state) => state.focusedSessionId);
  const session = useChatStore((state) =>
    focusedSessionId ? state.sessions[focusedSessionId] : undefined
  );
  const streamState = session?.streamState ?? "idle";
  const isRunning =
    streamState === "connecting" || streamState === "streaming" || streamState === "reconnecting";
  const { mainStatus, subStatus } = useChatStatus(session?.messages ?? NO_MESSAGES, isRunning);

  return {
    isRunning,
    label: isRunning ? subStatus || mainStatus || "Working" : null,
  };
}
