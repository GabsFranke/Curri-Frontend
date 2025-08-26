import { useChatSessionStore } from '@/store/chatSessionStore';

/**
 * Hook to get the current session ID, falling back to a default session
 * when no focused session is available (e.g., in non-chat contexts).
 * 
 * @returns The current session ID to use for session-scoped hooks
 */
export const useCurrentSession = (): string | null => {
  const { focusedSessionId } = useChatSessionStore();
  
  // Use focused session if available, otherwise use a default session
  // This allows CV components to work both in chat and standalone contexts
  return focusedSessionId;
};