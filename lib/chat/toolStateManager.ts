import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import {
  extractToolCallId,
  isToolCall,
  isToolResult,
} from "./messageProcessing";

export type ToolCallState = "loading" | "success" | "error";

export interface ToolState {
  toolCallId: string;
  state: ToolCallState;
  toolCall: ChatMessage;
  toolResult?: ChatMessage;
  isCollapsed: boolean;
  timestamp: string;
}

export interface ToolStateUpdate {
  state?: ToolCallState;
  toolResult?: ChatMessage;
  isCollapsed?: boolean;
}

/**
 * Manages the state of tool calls and their results
 * Tracks tool calls by tool_call_id and handles state transitions
 */
export class ToolStateManager {
  private toolStates = new Map<string, ToolState>();
  private listeners = new Set<(toolStates: Map<string, ToolState>) => void>();

  /**
   * Adds a listener for tool state changes
   */
  addListener(
    listener: (toolStates: Map<string, ToolState>) => void
  ): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notifies all listeners of state changes
   */
  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(new Map(this.toolStates)));
  }

  /**
   * Processes a message and updates tool states accordingly
   */
  processMessage(message: ChatMessage): void {
    let hasChanges = false;

    if (isToolCall(message)) {
      this.handleToolCall(message);
      hasChanges = true;
    } else if (isToolResult(message)) {
      this.handleToolResult(message);
      hasChanges = true;
    }

    if (hasChanges) {
      this.notifyListeners();
    }
  }

  /**
   * Processes multiple messages and updates tool states
   */
  processMessages(messages: ChatMessage[]): void {
    let hasChanges = false;

    for (const message of messages) {
      if (isToolCall(message) || isToolResult(message)) {
        this.processMessage(message);
        hasChanges = true;
      }
    }

    if (hasChanges) {
      this.notifyListeners();
    }
  }

  /**
   * Handles a tool call message
   */
  private handleToolCall(message: ChatMessage): void {
    const toolCallId = extractToolCallId(message);

    if (!toolCallId) {
      console.warn("Tool call message missing tool_call_id:", message);
      return;
    }

    const existingState = this.toolStates.get(toolCallId);

    if (!existingState) {
      // Create new tool state
      const newState: ToolState = {
        toolCallId,
        state: "loading",
        toolCall: message,
        isCollapsed: false,
        timestamp: message.timestamp,
      };

      this.toolStates.set(toolCallId, newState);
    } else {
      // Update existing tool call (in case of message updates)
      existingState.toolCall = message;
      existingState.timestamp = message.timestamp;
    }
  }

  /**
   * Handles a tool result message
   */
  private handleToolResult(message: ChatMessage): void {
    const toolCallId = extractToolCallId(message);

    if (!toolCallId) {
      console.warn("Tool result message missing tool_call_id:", message);
      return;
    }

    const existingState = this.toolStates.get(toolCallId);

    if (!existingState) {
      console.warn(
        `Tool result received for unknown tool_call_id: ${toolCallId}`
      );
      return;
    }

    // Determine if this is an error result
    const isError = this.isErrorResult(message);

    // Update the tool state
    existingState.toolResult = message;
    existingState.state = isError ? "error" : "success";
    existingState.timestamp = message.timestamp;
  }

  /**
   * Determines if a tool result represents an error
   */
  private isErrorResult(message: ChatMessage): boolean {
    // Check metadata for error status
    if (message.metadata && typeof message.metadata === "object") {
      const metadata = message.metadata as Record<string, unknown>;
      if (metadata.status === "error") {
        return true;
      }
    }

    // Check content for error indicators
    if (typeof message.content === "string") {
      const content = message.content.toLowerCase();
      return (
        content.includes("error") ||
        content.includes("failed") ||
        content.includes("exception")
      );
    }

    if (message.content && typeof message.content === "object") {
      const content = message.content as Record<string, unknown>;
      if (content.error || content.status === "error") {
        return true;
      }
    }

    return false;
  }

  /**
   * Gets the current state of a tool call
   */
  getToolState(toolCallId: string): ToolState | undefined {
    return this.toolStates.get(toolCallId);
  }

  /**
   * Updates the state of a tool call
   */
  updateToolState(toolCallId: string, update: ToolStateUpdate): void {
    const existingState = this.toolStates.get(toolCallId);

    if (!existingState) {
      console.warn(`Attempted to update unknown tool_call_id: ${toolCallId}`);
      return;
    }

    // Apply updates
    if (update.state !== undefined) {
      existingState.state = update.state;
    }

    if (update.toolResult !== undefined) {
      existingState.toolResult = update.toolResult;
    }

    if (update.isCollapsed !== undefined) {
      existingState.isCollapsed = update.isCollapsed;
    }

    existingState.timestamp = new Date().toISOString();

    this.notifyListeners();
  }

  /**
   * Links a tool result to its corresponding tool call
   */
  linkToolResult(toolCallId: string, result: ChatMessage): void {
    this.updateToolState(toolCallId, {
      toolResult: result,
      state: this.isErrorResult(result) ? "error" : "success",
    });
  }

  /**
   * Gets all tool states
   */
  getAllToolStates(): Map<string, ToolState> {
    return new Map(this.toolStates);
  }

  /**
   * Gets all tool states as an array
   */
  getToolStatesArray(): ToolState[] {
    return Array.from(this.toolStates.values());
  }

  /**
   * Clears all tool states
   */
  clear(): void {
    this.toolStates.clear();
    this.notifyListeners();
  }

  /**
   * Removes a specific tool state
   */
  removeToolState(toolCallId: string): void {
    if (this.toolStates.delete(toolCallId)) {
      this.notifyListeners();
    }
  }

  /**
   * Gets tool states that are currently loading
   */
  getLoadingToolStates(): ToolState[] {
    return this.getToolStatesArray().filter(
      (state) => state.state === "loading"
    );
  }

  /**
   * Gets tool states that have completed (success or error)
   */
  getCompletedToolStates(): ToolState[] {
    return this.getToolStatesArray().filter(
      (state) => state.state !== "loading"
    );
  }

  /**
   * Checks if there are any loading tool calls
   */
  hasLoadingTools(): boolean {
    return this.getLoadingToolStates().length > 0;
  }

  /**
   * Sets the collapsed state for a tool
   */
  setToolCollapsed(toolCallId: string, isCollapsed: boolean): void {
    this.updateToolState(toolCallId, { isCollapsed });
  }

  /**
   * Toggles the collapsed state for a tool
   */
  toggleToolCollapsed(toolCallId: string): void {
    const state = this.getToolState(toolCallId);
    if (state) {
      this.setToolCollapsed(toolCallId, !state.isCollapsed);
    }
  }
}

/**
 * Creates a new ToolStateManager instance
 */
export function createToolStateManager(): ToolStateManager {
  return new ToolStateManager();
}
