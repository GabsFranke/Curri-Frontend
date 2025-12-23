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

/**
 * Active Context - current working context for a chat session
 */
export interface ActiveContext {
  cvId?: string | null;
  cvName?: string | null;
  templateId?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  jobDescription?: string | null;
  jobPostUrl?: string | null;
}

/**
 * Agent Task - represents a logical unit of work performed by an agent
 * Tasks are created by grouping messages between routing boundaries
 */
export interface AgentTask {
  id: string;
  title: string; // from routing reasoning
  messages: ChatMessage[];
  startIndex: number;
  endIndex: number;
  completionStatus?: string; // from __end__ or wait_for_user reasoning
  isWaiting?: boolean; // true if closed by wait_for_user
  
  // Development mode metadata
  agentName?: string;
  tier?: string;
  namespace?: string[];
  prompt?: string;
}
