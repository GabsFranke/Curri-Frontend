// Message processing utilities
export {
  groupMessages,
  shouldGroupMessages,
  extractToolCallId,
  isToolCall,
  isToolResult,
  type ProcessedMessage,
  type MessageGroup,
} from "./messageProcessing";

// Tool state management
export {
  ToolStateManager,
  createToolStateManager,
  type ToolState,
  type ToolCallState,
  type ToolStateUpdate,
} from "./toolStateManager";

// React hooks
export {
  useToolStateManager,
  useToolState,
} from "../../hooks/useToolStateManager";
