import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import { ToolStateManager, createToolStateManager } from "../toolStateManager";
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

describe("ToolStateManager", () => {
  let manager: ToolStateManager;

  beforeEach(() => {
    manager = createToolStateManager();
  });

  describe("processMessage", () => {
    it("should handle tool call messages", () => {
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );

      manager.processMessage(toolCall);

      const state = manager.getToolState("call_123");
      expect(state).toBeDefined();
      expect(state?.state).toBe("loading");
      expect(state?.toolCall).toBe(toolCall);
      expect(state?.toolResult).toBeUndefined();
    });

    it("should handle tool result messages", () => {
      // First add a tool call
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);

      // Then add the result
      const toolResult = createMessage(
        "result_1",
        "TOOL_RESULT",
        "search results",
        "2024-01-01T10:00:30Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolResult);

      const state = manager.getToolState("call_123");
      expect(state?.state).toBe("success");
      expect(state?.toolResult).toBe(toolResult);
    });

    it("should detect error results", () => {
      // Add tool call
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);

      // Add error result
      const errorResult = createMessage(
        "result_1",
        "TOOL_RESULT",
        "Error: Search failed",
        "2024-01-01T10:00:30Z",
        { tool_call_id: "call_123", status: "error" }
      );
      manager.processMessage(errorResult);

      const state = manager.getToolState("call_123");
      expect(state?.state).toBe("error");
    });

    it("should ignore messages without tool_call_id", () => {
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z"
      );

      const consoleSpy = jest
        .spyOn(console, "warn")
        .mockImplementation(() => {});
      manager.processMessage(toolCall);

      expect(consoleSpy).toHaveBeenCalledWith(
        "Tool call message missing tool_call_id:",
        toolCall
      );
      expect(manager.getAllToolStates().size).toBe(0);

      consoleSpy.mockRestore();
    });
  });

  describe("processMessages", () => {
    it("should process multiple messages correctly", () => {
      const messages = [
        createMessage("1", "USER", "Hello", "2024-01-01T10:00:00Z"),
        createMessage("call_1", "TOOL_CALL", "search", "2024-01-01T10:00:30Z", {
          tool_call_id: "call_123",
        }),
        createMessage(
          "result_1",
          "TOOL_RESULT",
          "results",
          "2024-01-01T10:01:00Z",
          { tool_call_id: "call_123" }
        ),
        createMessage("2", "AGENT", "Based on search", "2024-01-01T10:01:30Z"),
      ];

      manager.processMessages(messages);

      expect(manager.getAllToolStates().size).toBe(1);
      const state = manager.getToolState("call_123");
      expect(state?.state).toBe("success");
    });
  });

  describe("updateToolState", () => {
    beforeEach(() => {
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);
    });

    it("should update tool state", () => {
      manager.updateToolState("call_123", { state: "success" });

      const state = manager.getToolState("call_123");
      expect(state?.state).toBe("success");
    });

    it("should update collapsed state", () => {
      manager.updateToolState("call_123", { isCollapsed: true });

      const state = manager.getToolState("call_123");
      expect(state?.isCollapsed).toBe(true);
    });

    it("should warn for unknown tool_call_id", () => {
      const consoleSpy = jest
        .spyOn(console, "warn")
        .mockImplementation(() => {});

      manager.updateToolState("unknown_id", { state: "success" });

      expect(consoleSpy).toHaveBeenCalledWith(
        "Attempted to update unknown tool_call_id: unknown_id"
      );

      consoleSpy.mockRestore();
    });
  });

  describe("linkToolResult", () => {
    it("should link tool result and update state", () => {
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);

      const result = createMessage(
        "result_1",
        "TOOL_RESULT",
        "results",
        "2024-01-01T10:00:30Z",
        { tool_call_id: "call_123" }
      );

      manager.linkToolResult("call_123", result);

      const state = manager.getToolState("call_123");
      expect(state?.toolResult).toBe(result);
      expect(state?.state).toBe("success");
    });
  });

  describe("query methods", () => {
    beforeEach(() => {
      // Add multiple tool calls in different states
      const toolCall1 = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      const toolCall2 = createMessage(
        "call_2",
        "TOOL_CALL",
        "analyze",
        "2024-01-01T10:00:30Z",
        { tool_call_id: "call_456" }
      );

      manager.processMessage(toolCall1);
      manager.processMessage(toolCall2);

      // Complete one tool call
      const result1 = createMessage(
        "result_1",
        "TOOL_RESULT",
        "results",
        "2024-01-01T10:01:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(result1);
    });

    it("should return loading tool states", () => {
      const loading = manager.getLoadingToolStates();
      expect(loading).toHaveLength(1);
      expect(loading[0].toolCallId).toBe("call_456");
    });

    it("should return completed tool states", () => {
      const completed = manager.getCompletedToolStates();
      expect(completed).toHaveLength(1);
      expect(completed[0].toolCallId).toBe("call_123");
    });

    it("should check if has loading tools", () => {
      expect(manager.hasLoadingTools()).toBe(true);
    });

    it("should return all tool states as array", () => {
      const states = manager.getToolStatesArray();
      expect(states).toHaveLength(2);
    });
  });

  describe("collapsed state management", () => {
    beforeEach(() => {
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);
    });

    it("should set collapsed state", () => {
      manager.setToolCollapsed("call_123", true);

      const state = manager.getToolState("call_123");
      expect(state?.isCollapsed).toBe(true);
    });

    it("should toggle collapsed state", () => {
      expect(manager.getToolState("call_123")?.isCollapsed).toBe(false);

      manager.toggleToolCollapsed("call_123");
      expect(manager.getToolState("call_123")?.isCollapsed).toBe(true);

      manager.toggleToolCollapsed("call_123");
      expect(manager.getToolState("call_123")?.isCollapsed).toBe(false);
    });
  });

  describe("listeners", () => {
    it("should notify listeners on state changes", () => {
      const listener = jest.fn();
      const unsubscribe = manager.addListener(listener);

      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);

      expect(listener).toHaveBeenCalledWith(expect.any(Map));

      unsubscribe();
    });

    it("should remove listeners correctly", () => {
      const listener = jest.fn();
      const unsubscribe = manager.addListener(listener);
      unsubscribe();

      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("clear and remove", () => {
    beforeEach(() => {
      const toolCall = createMessage(
        "call_1",
        "TOOL_CALL",
        "search",
        "2024-01-01T10:00:00Z",
        { tool_call_id: "call_123" }
      );
      manager.processMessage(toolCall);
    });

    it("should clear all tool states", () => {
      expect(manager.getAllToolStates().size).toBe(1);

      manager.clear();

      expect(manager.getAllToolStates().size).toBe(0);
    });

    it("should remove specific tool state", () => {
      expect(manager.getToolState("call_123")).toBeDefined();

      manager.removeToolState("call_123");

      expect(manager.getToolState("call_123")).toBeUndefined();
    });
  });
});
