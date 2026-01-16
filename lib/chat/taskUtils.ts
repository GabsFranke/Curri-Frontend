import { TodoItem } from "@/hooks/useTodoState";

/**
 * Efficiently calculates leaf tasks (tasks with no children) from a list of todos.
 * Uses O(N) complexity instead of O(N²) by building a set of parent IDs first.
 *
 * @param todos - Array of todo items with hierarchical IDs (e.g., "1", "1.1", "1.1.1")
 * @returns Array of leaf tasks (tasks that have no children)
 */
export function getLeafTasks(todos: TodoItem[]): TodoItem[] {
  // Build a set of all parent task IDs in O(N) time
  const parentIds = new Set<string>();

  todos.forEach((todo) => {
    const parts = todo.id.split(".");
    if (parts.length > 1) {
      // This task has a parent, so add the parent ID to the set
      const parentId = parts.slice(0, -1).join(".");
      parentIds.add(parentId);
    }
  });

  // Filter for tasks whose IDs are not in the parent set (O(N) time)
  return todos.filter((todo) => !parentIds.has(todo.id));
}
