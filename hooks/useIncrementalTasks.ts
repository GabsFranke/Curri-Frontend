import { useState, useEffect, useRef } from "react";
import {
  ChatMessage,
  AgentTask,
} from "@/components/dashboard/chat/types/chat.types";

/**
 * Incrementally builds task list from messages without recomputing from scratch.
 *
 * This hook processes only NEW messages since the last update, making it O(k) where
 * k = number of new messages (typically 1-5 during streaming) instead of O(n) where
 * n = total messages.
 *
 * Performance comparison:
 * - Full recompute: O(n) on every message → 1000 messages × 1000 updates = 1M operations
 * - Incremental: O(k) on every message → 1000 messages total = 1K operations
 *
 * @param messages - Array of chat messages (grows during streaming)
 * @returns Array of AgentTask objects representing logical work units
 */
export function useIncrementalTasks(messages: ChatMessage[]): AgentTask[] {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const lastProcessedIndexRef = useRef(0);

  useEffect(() => {
    // Check if messages array was replaced (length decreased)
    if (messages.length < lastProcessedIndexRef.current) {
      // Reset everything and reprocess from scratch
      lastProcessedIndexRef.current = 0;
      setTasks([]);
      // Don't return - continue to process all messages below
    }

    // Only process messages we haven't seen yet
    const newMessages = messages.slice(lastProcessedIndexRef.current);

    if (newMessages.length === 0) return;

    setTasks((prevTasks) => {
      // If we just reset (lastProcessedIndexRef is 0), start fresh
      const updatedTasks =
        lastProcessedIndexRef.current === 0 ? [] : [...prevTasks];
      
      // Get the last task, but only if it's not completed
      // Completed tasks should not receive new messages
      const lastTask = updatedTasks[updatedTasks.length - 1];
      let currentTask: AgentTask | undefined =
        lastTask && !lastTask.completionStatus ? lastTask : undefined;

      for (let i = 0; i < newMessages.length; i++) {
        const msg = newMessages[i];
        const absoluteIndex = lastProcessedIndexRef.current + i;

        // Check if this message is a routing boundary
        if (isRouteToBoundary(msg)) {
          const { nextAgent, userFacingMsg, prompt } = extractRoutingInfo(msg);

          // Handle task completion or waiting
          if (nextAgent === "__end__" || nextAgent === "wait_for_user") {
            if (currentTask) {
              // Create a new task object with completion status
              const completedTask = {
                ...currentTask,
                completionStatus: userFacingMsg,
                isWaiting: nextAgent === "wait_for_user" ? true : undefined,
              };

              // Replace the task in the array with the updated version
              const taskIndex = updatedTasks.indexOf(currentTask);
              if (taskIndex !== -1) {
                updatedTasks[taskIndex] = completedTask;
              }

              // Set currentTask to undefined so next message creates a new task
              // This prevents coordinator messages from being added to completed specialist tasks
              currentTask = undefined;
            }
          }
          // Start new task for agent transition
          else {
            // Extract metadata from the routing message
            const metadata = msg.metadata as Record<string, unknown> | null;

            // Generate a unique task ID using absolute index and timestamp
            const taskId = msg.id
              ? `task-${msg.id}`
              : `task-${absoluteIndex}-${Date.now()}`;

            currentTask = {
              id: taskId,
              title: userFacingMsg || "Working...",
              messages: [],
              startIndex: absoluteIndex,
              endIndex: 0,
              agentName: metadata?.agentName as string | undefined,
              tier: metadata?.tier as string | undefined,
              namespace: metadata?.namespace as string[] | undefined,
              prompt: prompt,
            };
            updatedTasks.push(currentTask);
          }
        }
        // Add regular messages to current task (skip route_to messages and USER messages)
        else if (
          msg.metadata?.tool_name !== "route_to" &&
          msg.role !== "USER"
        ) {
          const metadata = msg.metadata as Record<string, unknown> | null;
          const msgAgentName = metadata?.agentName as string | undefined;
          
          // Check if agent changed (specialist -> coordinator or vice versa)
          // This handles cases where messages arrive before the route_to __end__
          // Only trigger if BOTH tasks have agent names (don't trigger for empty tasks from route_to)
          const agentChanged = currentTask && 
                               msgAgentName && 
                               currentTask.agentName && 
                               currentTask.messages.length > 0 && // Only if current task has messages
                               msgAgentName !== currentTask.agentName;
          
          // Create initial task if none exists OR if agent changed
          if (!currentTask || agentChanged) {
            if (process.env.NODE_ENV === 'development' && agentChanged) {
              console.log('[useIncrementalTasks] Agent changed from', currentTask?.agentName, 'to', msgAgentName, '- creating new task');
            }

            // Generate a unique task ID using absolute index and timestamp
            const taskId = msg.id
              ? `task-${msg.id}`
              : `task-${absoluteIndex}-${Date.now()}`;

            currentTask = {
              id: taskId,
              title: "Working...",
              messages: [],
              startIndex: absoluteIndex,
              endIndex: 0,
              agentName: msgAgentName,
              tier: metadata?.tier as string | undefined,
              namespace: metadata?.namespace as string[] | undefined,
            };
            updatedTasks.push(currentTask);
          }

          // Create a new task object to ensure React detects the change
          const updatedTask = {
            ...currentTask,
            messages: [...currentTask.messages, msg],
            endIndex: absoluteIndex + 1,
          };

          // Update task metadata from message if available (for dev mode display)
          updateTaskMetadata(updatedTask, msg);

          // Replace the task in the array with the updated version
          const taskIndex = updatedTasks.indexOf(currentTask);
          if (taskIndex !== -1) {
            updatedTasks[taskIndex] = updatedTask;
          }

          // Update currentTask reference for next iteration
          currentTask = updatedTask;
        }
      }

      lastProcessedIndexRef.current = messages.length;
      return updatedTasks;
    });
  }, [messages]);

  return tasks;
}

/**
 * Update task metadata from a message if it contains agent metadata.
 * This ensures we capture the actual agent that's working on the task.
 *
 * The metadata is extracted from the task's own messages (not from routing calls)
 * to ensure we show the agent that's actually doing the work.
 */
function updateTaskMetadata(task: AgentTask, msg: ChatMessage): void {
  const metadata = msg.metadata as Record<string, unknown> | null;

  // Update agent metadata if present (for dev mode display)
  // Only update if message has metadata (don't overwrite with undefined)
  if (metadata?.agentName) {
    task.agentName = metadata.agentName as string;
  }
  if (metadata?.tier) {
    task.tier = metadata.tier as string;
  }
  if (metadata?.namespace) {
    task.namespace = metadata.namespace as string[];
  }
  if (metadata?.prompt) {
    task.prompt = metadata.prompt as string;
  }
}

/**
 * Check if a message represents a routing boundary (route_to tool call)
 */
function isRouteToBoundary(msg: ChatMessage): boolean {
  return msg.metadata?.tool_name === "route_to" && msg.role === "TOOL_CALL";
}

/**
 * Extract routing information from a route_to tool call
 */
function extractRoutingInfo(msg: ChatMessage): {
  nextAgent: string;
  userFacingMsg: string;
  prompt?: string;
} {
  const toolInput = msg.metadata?.tool_input as
    | Record<string, unknown>
    | undefined;

  return {
    nextAgent: String(toolInput?.next || ""),
    userFacingMsg: String(toolInput?.user_facing_msg || ""),
    prompt: toolInput?.prompt ? String(toolInput.prompt) : undefined,
  };
}
