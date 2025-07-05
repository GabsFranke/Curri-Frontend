import { ChatMessage as StoreChatMessage } from "@/store/chatSessionStore";

export type ChatMessage = StoreChatMessage;

/**
 * Props for individual message components.
 */
export interface MessageComponentProps {
  message: ChatMessage;
  showTimestamp?: boolean;
  showAvatar?: boolean;
}
