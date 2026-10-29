import { v4 as uuidv4 } from "uuid";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

/**
 * Opens a new chat (Curri picks the agent) and shows it. When the chat shown
 * is already a new one (never saved, nothing sent, nothing waiting to be
 * sent), it stays: New chat never piles up empty chats.
 */
export function startNewChat(isSaved: (sessionId: string) => boolean = () => false): string {
  const sessions = useChatSessionStore.getState();
  const focused = sessions.focusedSessionId;
  if (focused && sessions.activeSessionIds.includes(focused) && !isSaved(focused)) {
    const state = useChatStore.getState().sessions[focused];
    const isEmpty = !!state && state.messages.length === 0 && state.streamState === "idle" && !sessions.getInitialMessage(focused);
    if (isEmpty) return focused;
  }

  const sessionId = uuidv4();
  useChatStore.getState().createNewSession(sessionId, "auto", useUserSettingsStore.getState().modelGroup);
  sessions.openSession(sessionId);
  return sessionId;
}
