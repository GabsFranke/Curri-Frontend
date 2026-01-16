import { describe, it, expect } from "@jest/globals";
import {
  groupMessages,
  createToolStateManager,
  extractToolCallId,
} from "../index";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

// Helper function to create test messages
const createMessage = (
  id: string,
  role: ChatMessage["role"],
  content: string | Record<string, unknown>,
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

describe("Chat Utilities Integration", () => {
  it("should handle a complete chat flow with tool calls", () => {
    // Create a realistic chat conversation with tool calls
    const messages: ChatMessage[] = [
      createMessage(
        "1",
        "USER",
        "Search for information about React",
        "2024-01-01T10:00:00Z"
      ),
      createMessage(
        "call_1",
        "TOOL_CALL",
        "web_search",
        "2024-01-01T10:00:30Z",
        { tool_call_id: "call_123", tool_input: { query: "React information" } }
      ),
      createMessage(
        "result_1",
        "TOOL_RESULT",
        "Found 10 results about React",
        "2024-01-01T10:01:00Z",
        {
          tool_call_id: "call_123",
          tool_output: { results: ["React docs", "React tutorial"] },
        }
      ),
      createMessage(
        "2",
        "AGENT",
        "Based on my search, here is what I found about React:",
        "2024-01-01T10:01:30Z"
      ),
      createMessage(
        "3",
        "AGENT",
        "React is a JavaScript library for building user interfaces.",
        "2024-01-01T10:01:45Z"
      ),
      createMessage(
        "4",
        "USER",
        "Can you search for Vue.js as well?",
        "2024-01-01T10:02:00Z"
      ),
      createMessage(
        "call_2",
        "TOOL_CALL",
        "web_search",
        "2024-01-01T10:02:30Z",
        {
          tool_call_id: "call_456",
          tool_input: { query: "Vue.js information" },
        }
      ),
    ];

    // Test message grouping
    const groups = groupMessages(messages);

    // With the current implementation, agent-related messages are grouped together
    expect(groups).toHaveLength(4);
    expect(groups[0].role).toBe("USER");
    expect(groups[0].messages).toHaveLength(1);
    // Agent-related messages (TOOL_CALL, TOOL_RESULT, AGENT) are grouped together
    expect(groups[1].role).toBe("TOOL_CALL"); // Group contains TOOL_CALL, TOOL_RESULT, and AGENT messages
    expect(groups[1].messages).toHaveLength(4); // TOOL_CALL + TOOL_RESULT + 2 AGENT messages
    expect(groups[2].role).toBe("USER");
    expect(groups[2].messages).toHaveLength(1);
    expect(groups[3].role).toBe("TOOL_CALL");
    expect(groups[3].messages).toHaveLength(1);

    // Test tool state management
    const manager = createToolStateManager();
    manager.processMessages(messages);

    // Check first tool call (completed)
    const toolState1 = manager.getToolState("call_123");
    expect(toolState1).toBeDefined();
    expect(toolState1?.state).toBe("success");
    expect(toolState1?.toolCall.content).toBe("web_search");
    expect(toolState1?.toolResult?.content).toBe(
      "Found 10 results about React"
    );

    // Check second tool call (still loading)
    const toolState2 = manager.getToolState("call_456");
    expect(toolState2).toBeDefined();
    expect(toolState2?.state).toBe("loading");
    expect(toolState2?.toolResult).toBeUndefined();

    // Verify query methods
    expect(manager.hasLoadingTools()).toBe(true);
    expect(manager.getLoadingToolStates()).toHaveLength(1);
    expect(manager.getCompletedToolStates()).toHaveLength(1);

    // Test tool_call_id extraction
    const toolCallId1 = extractToolCallId(messages[1]);
    const toolCallId2 = extractToolCallId(messages[6]);
    expect(toolCallId1).toBe("call_123");
    expect(toolCallId2).toBe("call_456");
  });

  it("should handle error tool results correctly", () => {
    const messages: ChatMessage[] = [
      createMessage("call_1", "TOOL_CALL", "search", "2024-01-01T10:00:00Z", {
        tool_call_id: "call_123",
      }),
      createMessage(
        "result_1",
        "TOOL_RESULT",
        "Error: Network timeout",
        "2024-01-01T10:00:30Z",
        { tool_call_id: "call_123", status: "error" }
      ),
    ];

    const manager = createToolStateManager();
    manager.processMessages(messages);

    const toolState = manager.getToolState("call_123");
    expect(toolState?.state).toBe("error");
    expect(toolState?.toolResult?.content).toBe("Error: Network timeout");
  });

  it("should handle multiple tool calls with same timing", () => {
    const timestamp = "2024-01-01T10:00:00Z";
    const messages: ChatMessage[] = [
      createMessage("call_1", "TOOL_CALL", "search", timestamp, {
        tool_call_id: "call_123",
      }),
      createMessage("call_2", "TOOL_CALL", "analyze", timestamp, {
        tool_call_id: "call_456",
      }),
    ];

    // Test grouping - should group same role messages with same timestamp
    const groups = groupMessages(messages);
    expect(groups).toHaveLength(1);
    expect(groups[0].messages).toHaveLength(2);

    // Test tool state management
    const manager = createToolStateManager();
    manager.processMessages(messages);

    expect(manager.getAllToolStates().size).toBe(2);
    expect(manager.getToolState("call_123")).toBeDefined();
    expect(manager.getToolState("call_456")).toBeDefined();
    expect(manager.hasLoadingTools()).toBe(true);
  });
});
