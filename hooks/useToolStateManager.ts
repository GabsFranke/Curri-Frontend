import { useEffect, useState, useRef, useCallback } from "react";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import {
  ToolStateManager,
  ToolState,
  ToolStateUpdate,
  createToolStateManager,
} from "../lib/chat/toolStateManager";

/**
 * React hook for managing tool call states
 * Provides a ToolStateManager instance and reactive state updates
 */
export function useToolStateManager(messages: ChatMessage[] = []) {
  const managerRef = useRef<ToolStateManager | undefined>(undefined);
  const [toolStates, setToolStates] = useState<Map<string, ToolState>>(
    () => new Map()
  );

  // Initialize manager on first render
  if (!managerRef.current) {
    managerRef.current = createToolStateManager();
  }

  const manager = managerRef.current;

  // Set up listener for tool state changes
  useEffect(() => {
    const unsubscribe = manager.addListener((newToolStates) => {
      setToolStates(newToolStates);
    });

    return unsubscribe;
  }, [manager]);

  // Process messages when they change
  useEffect(() => {
    manager.processMessages(messages);
  }, [messages, manager]);

  // Memoized helper functions
  const getToolState = useCallback(
    (toolCallId: string) => {
      return manager.getToolState(toolCallId);
    },
    [manager]
  );

  const updateToolState = useCallback(
    (toolCallId: string, update: ToolStateUpdate) => {
      manager.updateToolState(toolCallId, update);
    },
    [manager]
  );

  const linkToolResult = useCallback(
    (toolCallId: string, result: ChatMessage) => {
      manager.linkToolResult(toolCallId, result);
    },
    [manager]
  );

  const setToolCollapsed = useCallback(
    (toolCallId: string, isCollapsed: boolean) => {
      manager.setToolCollapsed(toolCallId, isCollapsed);
    },
    [manager]
  );

  const toggleToolCollapsed = useCallback(
    (toolCallId: string) => {
      manager.toggleToolCollapsed(toolCallId);
    },
    [manager]
  );

  const getLoadingToolStates = useCallback(() => {
    return manager.getLoadingToolStates();
  }, [manager]);

  const getCompletedToolStates = useCallback(() => {
    return manager.getCompletedToolStates();
  }, [manager]);

  const hasLoadingTools = useCallback(() => {
    return manager.hasLoadingTools();
  }, [manager]);

  const clear = useCallback(() => {
    manager.clear();
  }, [manager]);

  return {
    // State
    toolStates,
    toolStatesArray: Array.from(toolStates.values()),

    // Actions
    getToolState,
    updateToolState,
    linkToolResult,
    setToolCollapsed,
    toggleToolCollapsed,
    clear,

    // Queries
    getLoadingToolStates,
    getCompletedToolStates,
    hasLoadingTools,

    // Manager instance (for advanced usage)
    manager,
  };
}

/**
 * Hook for getting a specific tool state
 */
export function useToolState(toolCallId: string, messages: ChatMessage[] = []) {
  const {
    getToolState,
    updateToolState,
    setToolCollapsed,
    toggleToolCollapsed,
  } = useToolStateManager(messages);
  const [toolState, setToolState] = useState<ToolState | undefined>();

  useEffect(() => {
    const state = getToolState(toolCallId);
    setToolState(state);
  }, [toolCallId, getToolState]);

  const updateState = useCallback(
    (update: ToolStateUpdate) => {
      updateToolState(toolCallId, update);
    },
    [toolCallId, updateToolState]
  );

  const setCollapsed = useCallback(
    (isCollapsed: boolean) => {
      setToolCollapsed(toolCallId, isCollapsed);
    },
    [toolCallId, setToolCollapsed]
  );

  const toggleCollapsed = useCallback(() => {
    toggleToolCollapsed(toolCallId);
  }, [toolCallId, toggleToolCollapsed]);

  return {
    toolState,
    updateState,
    setCollapsed,
    toggleCollapsed,
  };
}
