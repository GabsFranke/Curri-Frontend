import { useMemo } from 'react';
import { ChatMessage } from '@/components/dashboard/chat/types/chat.types';

/**
 * Todo item structure matching the backend schema
 */
export interface TodoItem {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  owner: string | null; // Changed from optional to nullable to match API
  details: string | null; // Changed from optional to nullable to match API
}

/**
 * Tool input structure for write_todo tool calls
 */
interface TodoWriteToolInput {
  merge: boolean;
  todos: TodoItem[];
}

/**
 * Custom hook that derives the current todo state from chat messages.
 * 
 * This hook processes all write_todo tool calls and their results in chronological order.
 * It prioritizes tool results (which contain the complete todo list from the database)
 * over tool inputs (which may have incomplete data).
 * 
 * @param messages - Array of chat messages to process
 * @returns Current todo list derived from messages
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */
export function useTodoState(messages: ChatMessage[]): TodoItem[] {
  return useMemo(() => {
    // Find all write_todo tool calls
    const todoToolCalls = messages.filter(
      (msg) => msg.metadata?.tool_name === 'write_todo'
    );

    // Process in chronological order
    let currentTodos: TodoItem[] = [];

    todoToolCalls.forEach((toolCallMsg) => {
      const toolCallId = toolCallMsg.metadata!.tool_call_id as string | undefined;
      
      // Find the corresponding tool result (if tool_call_id exists)
      let toolResultMsg: ChatMessage | undefined;
      if (toolCallId) {
        // Search for TOOL_RESULT message with matching tool_call_id
        toolResultMsg = messages.find(
          (msg) =>
            msg.role === 'TOOL_RESULT' &&
            msg.metadata?.tool_call_id === toolCallId &&
            msg.metadata?.tool_output !== undefined
        );
      }

      // Try to extract todos from tool result first (most reliable)
      let todosProcessed = false;
      if (toolResultMsg) {
        const todos = extractTodosFromToolResult(toolResultMsg);
        if (todos) {
          currentTodos = todos;
          todosProcessed = true;
        }
      }

      // Fallback to tool input if result parsing failed or no result exists
      // WARNING: This should ONLY be used for CREATE operations, not UPDATE
      if (!todosProcessed) {
        const toolInput = toolCallMsg.metadata!.tool_input as TodoWriteToolInput;
        
        if (!toolInput || !Array.isArray(toolInput.todos)) {
          console.warn('Invalid write_todo tool input:', toolCallMsg);
          return;
        }

        if (toolInput.merge) {
          currentTodos = mergeTodos(currentTodos, toolInput.todos);
        } else {
          currentTodos = toolInput.todos;
        }
      }
    });

    return currentTodos;
  }, [messages]);
}

/**
 * Extract todos from tool result message.
 * The tool result contains the complete todo list from the database.
 * 
 * @param toolResultMsg - Tool result message
 * @returns Array of todos or null if parsing failed
 */
function extractTodosFromToolResult(toolResultMsg: ChatMessage): TodoItem[] | null {
  try {
    const toolOutput = toolResultMsg.metadata?.tool_output;
    
    // If it's a string, it could be either:
    // 1. Plain text summary (direct from backend)
    // 2. JSON string that needs parsing
    if (typeof toolOutput === 'string') {
      // Try to parse as JSON first
      try {
        const parsed = JSON.parse(toolOutput);
        
        // Check if it has a summary field
        if (parsed.summary && typeof parsed.summary === 'string') {
          return parseTodoListFromSummary(parsed.summary);
        }
      } catch (_e) {
        // Not JSON - treat as plain text summary
        return parseTodoListFromSummary(toolOutput);
      }
    } else if (typeof toolOutput === 'object' && toolOutput !== null) {
      // Already parsed object
      const summary = (toolOutput as Record<string, unknown>).summary;
      
      if (typeof summary === 'string') {
        return parseTodoListFromSummary(summary);
      }
    }
    
    return null;
  } catch (error) {
    console.warn('Failed to extract todos from tool result:', error);
    return null;
  }
}

/**
 * Parse todo list from the summary text returned by write_todo tool.
 * 
 * Format example:
 * "Successfully merged todos. Current todo list:
 * 
 * ○ 1: Build your profile [profiling_coordinator]
 *   ○ 1.1: Gather work experience
 *     Details: Additional context for this task
 * ✓ 2: Create CV [application_coordinator]
 * 
 * Total: 3 todo(s)"
 * 
 * @param summary - Summary text from tool result
 * @returns Array of todos or null if parsing failed
 */
function parseTodoListFromSummary(summary: string): TodoItem[] | null {
  try {
    const todos: TodoItem[] = [];
    const lines = summary.split('\n');
    let currentTodo: TodoItem | null = null;
    
    for (const line of lines) {
      // Match todo line format: "  ○ 1.2: Content [owner]"
      const todoMatch = line.match(/^\s*(○|⋯|✓|✗)\s+([\d.]+):\s+(.+?)(?:\s+\[([^\]]+)\])?$/);
      
      if (todoMatch) {
        // Save previous todo if exists
        if (currentTodo) {
          todos.push(currentTodo);
        }
        
        const [, statusIcon, id, content, owner] = todoMatch;
        
        // Map status icon to status
        const statusMap: Record<string, TodoItem['status']> = {
          '○': 'pending',
          '⋯': 'in_progress',
          '✓': 'completed',
          '✗': 'cancelled',
        };
        
        const status = statusMap[statusIcon] || 'pending';
        
        currentTodo = {
          id,
          content: content.trim(),
          status,
          owner: owner || null,
          details: null, // Initialize as null, will be set if details line follows
        };
      } else {
        // Check if this is a details line for the current todo
        const detailsMatch = line.match(/^\s+Details:\s+(.+)$/);
        if (detailsMatch && currentTodo) {
          currentTodo.details = detailsMatch[1].trim();
        }
      }
    }
    
    // Don't forget to add the last todo
    if (currentTodo) {
      todos.push(currentTodo);
    }
    
    return todos.length > 0 ? todos : null;
  } catch (error) {
    console.warn('Failed to parse todo list from summary:', error);
    return null;
  }
}

/**
 * Merge new todos with existing ones.
 * 
 * - If todo ID exists, update it with new data
 * - If todo ID is new, insert it in correct hierarchical position
 * - Maintain hierarchical order (1, 1.1, 1.2, 2, 2.1, etc.)
 * 
 * @param existing - Current todo list
 * @param incoming - New todos to merge
 * @returns Merged todo list in hierarchical order
 * 
 * Requirements: 6.3
 */
export function mergeTodos(
  existing: TodoItem[],
  incoming: TodoItem[]
): TodoItem[] {
  const merged = [...existing];

  incoming.forEach((incomingTodo) => {
    // Skip todos with invalid IDs
    if (!incomingTodo || !incomingTodo.id) {
      console.warn('Skipping todo with invalid ID:', incomingTodo);
      return;
    }
    
    const existingIndex = merged.findIndex((t) => t.id === incomingTodo.id);

    if (existingIndex >= 0) {
      // Update existing todo
      merged[existingIndex] = incomingTodo;
    } else {
      // Add new todo in correct position based on ID
      const insertIndex = findInsertPosition(merged, incomingTodo.id);
      merged.splice(insertIndex, 0, incomingTodo);
    }
  });

  return merged;
}

/**
 * Find the correct position to insert a todo based on hierarchical ID.
 * 
 * Examples:
 * - "1.1" should come after "1" and before "1.2"
 * - "2" should come after "1.3" and before "3"
 * - "1.2.1" should come after "1.2" and before "1.2.2" or "1.3"
 * 
 * @param todos - Current todo list
 * @param id - Hierarchical ID to insert
 * @returns Index where the todo should be inserted
 * 
 * Requirements: 6.3
 */
export function findInsertPosition(todos: TodoItem[], id: string): number {
  // Guard against undefined or invalid IDs
  if (!id || typeof id !== 'string') {
    console.warn('Invalid todo ID provided to findInsertPosition:', id);
    return todos.length;
  }
  
  const idParts = id.split('.').map(Number);

  for (let i = 0; i < todos.length; i++) {
    const currentParts = todos[i].id.split('.').map(Number);

    if (compareIds(idParts, currentParts) < 0) {
      return i;
    }
  }

  return todos.length; // Insert at end
}

/**
 * Compare two hierarchical IDs.
 * 
 * Compares IDs level by level:
 * - [1] < [1, 1] < [1, 2] < [2]
 * - [1, 2, 1] < [1, 2, 2] < [1, 3]
 * 
 * @param a - First ID parts (e.g., [1, 2, 1])
 * @param b - Second ID parts (e.g., [1, 2, 2])
 * @returns -1 if a < b, 0 if a === b, 1 if a > b
 * 
 * Requirements: 6.3
 */
export function compareIds(a: number[], b: number[]): number {
  const maxLength = Math.max(a.length, b.length);

  for (let i = 0; i < maxLength; i++) {
    const aVal = a[i] || 0;
    const bVal = b[i] || 0;

    if (aVal < bVal) return -1;
    if (aVal > bVal) return 1;
  }

  return 0;
}
