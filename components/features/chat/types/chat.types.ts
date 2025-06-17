import { ChatMessage as StoreChatMessage } from "@/store/chatSessionStore";

/**
 * Represents a chat message in the UI.
 * This type defines the structure for all chat messages displayed in the UI.
 */
export type ChatMessage = Omit<StoreChatMessage, "type" | "metadata"> & {
  type: "USER" | "AGENT" | "SYSTEM" | "ERROR" | "TOOL_CALL" | "TOOL_RESULT";
  metadata?: {
    tool_name?: string;
    tool_input?: unknown;
    tool_output?: unknown;
    tool_call_id?: string;
    status?: "success" | "error";
    [key: string]: unknown;
  } | null;
};

/**
 * Props for individual message components.
 */
export interface MessageComponentProps {
  message: ChatMessage;
  showTimestamp?: boolean;
  showAvatar?: boolean;
}
