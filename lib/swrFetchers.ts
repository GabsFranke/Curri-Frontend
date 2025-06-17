import {
  getUserChatSessions,
  ApiSessionSummary,
  getChatMessagesForSession,
  ApiChatMessage,
} from "@/lib/apiClient";

/**
 * SWR fetcher for retrieving all chat session summaries for the authenticated user.
 * @param url - The SWR key, typically the API endpoint URL (e.g., '/api/v1/chat/sessions').
 */
export const fetcherChatSessions = async (
  _url: string
): Promise<ApiSessionSummary[]> => {
  return getUserChatSessions();
};

/**
 * SWR fetcher for retrieving all messages for a specific chat session.
 * @param url - The SWR key, expected to be the API endpoint URL (e.g., '/api/v1/chat/sessions/:sessionId').
 */
export const fetcherChatMessages = async (
  url: string
): Promise<ApiChatMessage[]> => {
  const parts = url.split("/");
  const sessionId = parts[parts.length - 1];

  if (!sessionId || parts[parts.length - 2] !== "sessions") {
    // Basic validation
    throw new Error(
      `Invalid SWR key for fetching chat messages: ${url}. Expected format like '/api/v1/chat/sessions/:sessionId'`
    );
  }
  return getChatMessagesForSession(sessionId);
};
