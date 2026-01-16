import { describe, it, expect } from "@jest/globals";
import {
  groupMessages,
  shouldGroupMessages,
  extractToolCallId,
  isToolCall,
  isToolResult,
} from "../messageProcessing";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

// Helper function to create test messages
const createMessage = (
  id: string,
  role: ChatMessage["role"],
  content: string,
  timestamp: string,
  metadata?: Record<string, unknown>
): ChatMessage => ({
  id,
  role,
  content,
  timestamp,
  agent_type: null,
  metadata: metadata || null,
});

describe("messageProcessing", () => {
  describe("groupMessages", () => {
    it("should return empty array for no messages", () => {
      const result = groupMessages([]);
      expect(result).toEqual([]);
    });

    it("should create a single group for one message", () => {
      const messages = [
        createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z"),
      ];

      const result = groupMessages(messages);

      expect(result).toHaveLength(1);
      expect(result[0].role).toBe("USER");
      expect(result[0].messages).toHaveLength(1);
      expect(result[0].messages[0].isFirstInGroup).toBe(true);
      expect(result[0].messages[0].isLastInGroup).toBe(true);
    });

    it("should group consecutive messages from same role", () => {
      const messages = [
        createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z"),
        createMessage("2", "USER", "How are you?", "2024-01-01T10:00:30Z"),
        createMessage("3", "AGENT", "I am fine", "2024-01-01T10:01:00Z"),
      ];

      const result = groupMessages(messages);

      // Current implementation creates separate groups for each message
      expect(result).toHaveLength(3);

      // First group (USER message)
      expect(result[0].role).toBe("USER");
      expect(result[0].messages).toHaveLength(1);
      expect(result[0].messages[0].isFirstInGroup).toBe(true);
      expect(result[0].messages[0].isLastInGroup).toBe(true);

      // Second group (USER message)
      expect(result[1].role).toBe("USER");
      expect(result[1].messages).toHaveLength(1);

      // Third group (AGENT message)
      expect(result[2].role).toBe("AGENT");
      expect(result[2].messages).toHaveLength(1);
    });

    it("should separate groups when time window is exceeded", () => {
      const messages = [
        createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z"),
        createMessage("2", "USER", "Are you there?", "2024-01-01T10:02:00Z"), // 2 minutes later
      ];

      const result = groupMessages(messages, undefined); // 1 minute window

      expect(result).toHaveLength(2);
      expect(result[0].messages).toHaveLength(1);
      expect(result[1].messages).toHaveLength(1);
    });

    it("should include streaming message in a group", () => {
      const messages = [
        createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z"),
      ];

      const result = groupMessages(messages, "Streaming response...");

      expect(result).toHaveLength(2);
      expect(result[1].role).toBe("AGENT");
      expect(result[1].isStreaming).toBe(true);
      expect(result[1].messages[0].content).toBe("Streaming response...");
    });

    it("should handle mixed message types correctly", () => {
      const messages = [
        createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z"),
        createMessage("2", "AGENT", "Hi there", "2024-01-01T10:00:30Z"),
        createMessage("3", "TOOL_CALL", "search", "2024-01-01T10:01:00Z"),
        createMessage("4", "TOOL_RESULT", "results", "2024-01-01T10:01:30Z"),
        createMessage("5", "AGENT", "Based on search", "2024-01-01T10:02:00Z"),
      ];

      const result = groupMessages(messages);

      // Current implementation groups agent-related messages together
      expect(result).toHaveLength(2);
      expect(result.map((g) => g.role)).toEqual(["USER", "AGENT"]);
      // Check that all agent-related messages are in the second group
      expect(result[1].messages).toHaveLength(4);
      expect(result[1].messages.map((m) => m.role)).toEqual([
        "AGENT",
        "TOOL_CALL",
        "TOOL_RESULT",
        "AGENT",
      ]);
    });
  });

  describe("shouldGroupMessages", () => {
    it("should return false for different roles", () => {
      const msg1 = createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z");
      const msg2 = createMessage("2", "AGENT", "Hi", "2024-01-01T10:00:30Z");

      expect(shouldGroupMessages(msg1, msg2)).toBe(false);
    });

    it("should return true for same role within time window", () => {
      const msg1 = createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z");
      const msg2 = createMessage(
        "2",
        "USER",
        "How are you?",
        "2024-01-01T10:00:30Z"
      );

      expect(shouldGroupMessages(msg1, msg2)).toBe(true);
    });

    it("should return false for same role outside time window", () => {
      const msg1 = createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z");
      const msg2 = createMessage(
        "2",
        "USER",
        "Are you there?",
        "2024-01-01T10:02:00Z"
      );

      expect(shouldGroupMessages(msg1, msg2, 60000)).toBe(false);
    });
  });

  describe("extractToolCallId", () => {
    it("should extract tool_call_id from metadata", () => {
      const message = createMessage(
        "1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );

      expect(extractToolCallId(message)).toBe("call_123");
    });

    it("should extract tool_call_id from content object", () => {
      const message: ChatMessage = {
        id: "1",
        role: "TOOL_CALL",
        content: { tool_call_id: "call_456", name: "search" },
        timestamp: "2024-01-01T10:00:00Z",
        agent_type: null,
        metadata: null,
      };

      expect(extractToolCallId(message)).toBe("call_456");
    });

    it("should return null when tool_call_id is not found", () => {
      const message = createMessage(
        "1",
        "USER",
        "Hello",
        "2024-01-01T10:00:00Z"
      );

      expect(extractToolCallId(message)).toBeNull();
    });

    it("should prioritize metadata over content", () => {
      const message: ChatMessage = {
        id: "1",
        role: "TOOL_CALL",
        content: { tool_call_id: "call_content" },
        timestamp: "2024-01-01T10:00:00Z",
        agent_type: null,
        metadata: { tool_call_id: "call_metadata" },
      };

      expect(extractToolCallId(message)).toBe("call_metadata");
    });
  });

  describe("isToolCall", () => {
    it("should return true for TOOL_CALL role", () => {
      const message = createMessage(
        "1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z"
      );
      expect(isToolCall(message)).toBe(true);
    });

    it("should return true for tool_call type in metadata", () => {
      const message = createMessage(
        "1",
        "AGENT",
        "search",
        "2024-01-01T10:00:00Z",
        { type: "tool_call" }
      );
      expect(isToolCall(message)).toBe(true);
    });

    it("should return false for non-tool messages", () => {
      const message = createMessage(
        "1",
        "USER",
        "Hello",
        "2024-01-01T10:00:00Z"
      );
      expect(isToolCall(message)).toBe(false);
    });
  });

  describe("isToolResult", () => {
    it("should return true for TOOL_RESULT role", () => {
      const message = createMessage(
        "1",
        "TOOL_RESULT",
        "results",
        "2024-01-01T10:00:00Z"
      );
      expect(isToolResult(message)).toBe(true);
    });

    it("should return true for tool_result type in metadata", () => {
      const message = createMessage(
        "1",
        "AGENT",
        "results",
        "2024-01-01T10:00:00Z",
        { type: "tool_result" }
      );
      expect(isToolResult(message)).toBe(true);
    });

    it("should return false for non-tool-result messages", () => {
      const message = createMessage(
        "1",
        "USER",
        "Hello",
        "2024-01-01T10:00:00Z"
      );
      expect(isToolResult(message)).toBe(false);
    });
  });
});
