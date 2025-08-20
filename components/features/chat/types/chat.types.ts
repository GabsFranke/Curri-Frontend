import { ApiChatMessage } from "@/lib/apiClient";

export type ChatMessage = ApiChatMessage;

/**
 * Props for individual message components.
 */
export interface MessageComponentProps {
  message: ChatMessage;
  showTimestamp?: boolean;
  showAvatar?: boolean;
}
