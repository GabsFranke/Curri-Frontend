import { useState, useEffect, useRef } from 'react';
import { ChatMessage, AgentTask } from '@/components/dashboard/chat/types/chat.types';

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

    setTasks(prevTasks => {
      // If we just reset (lastProcessedIndexRef is 0), start fresh
      const updatedTasks = lastProcessedIndexRef.current === 0 ? [] : [...prevTasks];
      let currentTask: AgentTask | undefined = updatedTasks[updatedTasks.length - 1];

      for (const msg of newMessages) {
        // Check if this message is a routing boundary
        if (isRouteToBoundary(msg)) {
          const { nextAgent, userFacingMsg, prompt } = extractRoutingInfo(msg);
          
          // Handle task completion or waiting
          if (nextAgent === '__end__' || nextAgent === 'wait_for_user') {
            if (currentTask) {
              currentTask.completionStatus = userFacingMsg;
              currentTask.isWaiting = nextAgent === 'wait_for_user' ? true : undefined;
              
              // Set currentTask to undefined so next message creates a new task
              // This prevents coordinator messages from being added to completed specialist tasks
              currentTask = undefined;
            }
          } 
          // Start new task for agent transition
          else {
            // Extract metadata from the routing message
            const metadata = msg.metadata as Record<string, unknown> | null;
            
            currentTask = {
              id: `task-${msg.id}`,
              title: userFacingMsg || 'Working...',
              messages: [],
              startIndex: lastProcessedIndexRef.current + newMessages.indexOf(msg),
              endIndex: 0,
              agentName: metadata?.agentName as string | undefined,
              tier: metadata?.tier as string | undefined,
              namespace: metadata?.namespace as string[] | undefined,
              prompt: prompt,
            };
            updatedTasks.push(currentTask);
          }
        } 
        // Add regular messages to current task (skip route_to messages)
        else if (msg.metadata?.tool_name !== 'route_to') {
          // Create initial task if none exists
          if (!currentTask) {
            const metadata = msg.metadata as Record<string, unknown> | null;
            
            currentTask = {
              id: `task-${msg.id}`,
              title: 'Working...',
              messages: [],
              startIndex: lastProcessedIndexRef.current + newMessages.indexOf(msg),
              endIndex: 0,
              agentName: metadata?.agentName as string | undefined,
              tier: metadata?.tier as string | undefined,
              namespace: metadata?.namespace as string[] | undefined,
            };
            updatedTasks.push(currentTask);
          }
          
          // Create new messages array to trigger React re-renders
          currentTask.messages = [...currentTask.messages, msg];
          currentTask.endIndex = lastProcessedIndexRef.current + newMessages.indexOf(msg) + 1;
          
          // Update task metadata from message if available (for dev mode display)
          updateTaskMetadata(currentTask, msg);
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
  return msg.metadata?.tool_name === 'route_to' && msg.role === 'TOOL_CALL';
}

/**
 * Extract routing information from a route_to tool call
 */
function extractRoutingInfo(msg: ChatMessage): {
  nextAgent: string;
  userFacingMsg: string;
  prompt?: string;
} {
  const toolInput = msg.metadata?.tool_input as Record<string, unknown> | undefined;
  
  return {
    nextAgent: String(toolInput?.next || ''),
    userFacingMsg: String(toolInput?.user_facing_msg || ''),
    prompt: toolInput?.prompt ? String(toolInput.prompt) : undefined,
  };
}
