import { ApiChatMessage } from "@/lib/apiClient";

export type ChatMessage = ApiChatMessage & {
  status?: "pending" | "confirmed";
};

/**
 * Props for individual message components.
 */
export interface MessageComponentProps {
  message: ChatMessage;
  showTimestamp?: boolean;
  showAvatar?: boolean;
}

/**
 * Enhanced message processing types for grouping and tool state management
 */
export interface ProcessedMessage extends ChatMessage {
  groupId: string;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
}

export interface MessageGroup {
  id: string;
  role: ChatMessage["role"];
  messages: ProcessedMessage[];
  timestamp: string;
  isStreaming?: boolean;
}

/**
 * Tool state management types
 */
export interface ToolState {
  toolCallId: string;
  state: 'loading' | 'success' | 'error';
  toolCall: ChatMessage;
  toolResult?: ChatMessage;
  isCollapsed: boolean;
}
