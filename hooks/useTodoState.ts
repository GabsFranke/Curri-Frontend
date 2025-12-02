import { useMemo } from 'react';
import { ChatMessage } from '@/components/dashboard/chat/types/chat.types';

/**
 * Todo item structure matching the backend schema
 */
export interface TodoItem {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  owner?: string;
  details?: string;
}

/**
 * Tool input structure for todo_write tool calls
 */
interface TodoWriteToolInput {
  merge: boolean;
  todos: TodoItem[];
}

/**
 * Custom hook that derives the current todo state from chat messages.
 * 
 * This hook processes all todo_write tool calls in chronological order,
 * applying merge or replace logic to build the current todo list.
 * 
 * @param messages - Array of chat messages to process
 * @returns Current todo list derived from messages
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */
export function useTodoState(messages: ChatMessage[]): TodoItem[] {
  return useMemo(() => {
    // Find all todo_write tool calls
    const todoMessages = messages.filter(
      (msg) =>
        msg.metadata?.tool_name === 'todo_write' &&
        msg.metadata?.tool_input
    );

    // Process in chronological order
    let currentTodos: TodoItem[] = [];

    todoMessages.forEach((msg) => {
      const toolInput = msg.metadata!.tool_input as TodoWriteToolInput;

      // Validate tool input structure
      if (!toolInput || !Array.isArray(toolInput.todos)) {
        console.warn('Invalid todo_write tool input:', msg);
        return;
      }

      if (toolInput.merge) {
        // Merge: Update existing todos or add new ones
        currentTodos = mergeTodos(currentTodos, toolInput.todos);
      } else {
        // Replace: Use new todos entirely
        currentTodos = toolInput.todos;
      }
    });

    return currentTodos;
  }, [messages]);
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
