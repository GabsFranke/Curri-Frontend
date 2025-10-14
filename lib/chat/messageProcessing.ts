import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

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
 * Groups messages by conversation flow, maintaining chronological order
 * Each message gets its own group unless it's a tool call/result that should be grouped with adjacent agent messages
 */
export function groupMessages(
  messages: ChatMessage[],
  streamingMessage?: string
): MessageGroup[] {
  if (!messages.length && !streamingMessage) {
    return [];
  }

  // Include streaming message if present
  const allMessages: ChatMessage[] = [...messages];
  if (streamingMessage) {
    allMessages.push({
      id: "streaming-agent-message",
      role: "AGENT",
      content: streamingMessage,
      timestamp: new Date().toISOString(),
      agent_type: null,
      metadata: null,
    });
  }

  const groups: MessageGroup[] = [];

  for (let i = 0; i < allMessages.length; i++) {
    const message = allMessages[i];

    // Check if this message should be grouped with the previous group
    const shouldGroupWithPrevious =
      groups.length > 0 &&
      shouldGroupWithPreviousMessage(groups[groups.length - 1], message);

    if (shouldGroupWithPrevious) {
      // Add to existing group
      const lastGroup = groups[groups.length - 1];
      const processedMessage: ProcessedMessage = {
        ...message,
        groupId: lastGroup.id,
        isFirstInGroup: false,
        isLastInGroup: false,
      };
      lastGroup.messages.push(processedMessage);

      // Update group timestamp to latest message
      const messageTime = new Date(message.timestamp).getTime();
      if (messageTime > new Date(lastGroup.timestamp).getTime()) {
        lastGroup.timestamp = message.timestamp;
      }
    } else {
      // Create new group
      const newGroup: MessageGroup = {
        id: `group-${message.role}-${i}`,
        role: message.role,
        messages: [
          {
            ...message,
            groupId: `group-${message.role}-${i}`,
            isFirstInGroup: true,
            isLastInGroup: true,
          },
        ],
        timestamp: message.timestamp,
        isStreaming: message.id === "streaming-agent-message",
      };
      groups.push(newGroup);
    }
  }

  // Finalize all groups
  groups.forEach(finalizeGroup);

  return groups;
}

/**
 * Determines if a message should be grouped with the previous message group
 * Groups all agent-related messages (AGENT, TOOL_CALL, TOOL_RESULT) together as one conversation turn
 */
function shouldGroupWithPreviousMessage(
  previousGroup: MessageGroup,
  message: ChatMessage
): boolean {
  // Group agent messages with previous agent-related groups
  if (message.role === "AGENT") {
    return (
      previousGroup.role === "AGENT" ||
      previousGroup.role === "TOOL_CALL" ||
      previousGroup.role === "TOOL_RESULT"
    );
  }

  // Group tool calls/results with agent-related groups
  if (
    message.role === "TOOL_CALL" ||
    message.role === "TOOL_RESULT" ||
    (message.metadata as Record<string, unknown>)?.type === "tool_call" ||
    (message.metadata as Record<string, unknown>)?.type === "tool_result"
  ) {
    return (
      previousGroup.role === "AGENT" ||
      previousGroup.role === "TOOL_CALL" ||
      previousGroup.role === "TOOL_RESULT"
    );
  }

  // Don't group USER, SYSTEM, ERROR messages with anything
  return false;
}

/**
 * Sets the isFirstInGroup and isLastInGroup flags for messages in a group
 */
function finalizeGroup(group: MessageGroup): void {
  if (group.messages.length === 0) return;

  group.messages.forEach((message, index) => {
    message.isFirstInGroup = index === 0;
    message.isLastInGroup = index === group.messages.length - 1;
  });
}

/**
 * Checks if two messages should be grouped together based on role and time proximity
 */
export function shouldGroupMessages(
  message1: ChatMessage,
  message2: ChatMessage,
  timeWindowMs: number = 60000
): boolean {
  if (message1.role !== message2.role) {
    return false;
  }

  const time1 = new Date(message1.timestamp).getTime();
  const time2 = new Date(message2.timestamp).getTime();

  return Math.abs(time2 - time1) <= timeWindowMs;
}

/**
 * Extracts tool_call_id from message metadata or content
 * Handles both string content and object content formats
 */
export function extractToolCallId(message: ChatMessage): string | null {
  // Check metadata first
  if (message.metadata && typeof message.metadata === "object") {
    const metadata = message.metadata as Record<string, unknown>;
    if (metadata.tool_call_id && typeof metadata.tool_call_id === "string") {
      return metadata.tool_call_id;
    }
  }

  // Check content if it's an object
  if (message.content && typeof message.content === "object") {
    const content = message.content as Record<string, unknown>;
    if (content.tool_call_id && typeof content.tool_call_id === "string") {
      return content.tool_call_id;
    }
  }

  return null;
}

/**
 * Checks if a message is a tool call
 */
export function isToolCall(message: ChatMessage): boolean {
  return (
    message.role === "TOOL_CALL" ||
    (message.metadata as Record<string, unknown>)?.type === "tool_call"
  );
}

/**
 * Checks if a message is a tool result
 */
export function isToolResult(message: ChatMessage): boolean {
  return (
    message.role === "TOOL_RESULT" ||
    (message.metadata as Record<string, unknown>)?.type === "tool_result"
  );
}
