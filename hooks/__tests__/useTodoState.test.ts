import { renderHook } from '@testing-library/react';
import {
  useTodoState,
  mergeTodos,
  findInsertPosition,
  compareIds,
  TodoItem,
} from '../useTodoState';
import { ChatMessage } from '@/components/dashboard/chat/types/chat.types';

describe('useTodoState', () => {
  describe('useTodoState hook', () => {
    it('should return empty array when no messages exist', () => {
      const messages: ChatMessage[] = [];
      const { result } = renderHook(() => useTodoState(messages));

      expect(result.current).toEqual([]);
    });

    it('should return empty array when no write_todo messages exist', () => {
      const messages: ChatMessage[] = [
        {
          id: '1',
          role: 'USER',
          content: 'Hello',
          timestamp: '2024-01-01T00:00:00Z',
          agent_type: null,
          metadata: null,
        },
        {
          id: '2',
          role: 'AGENT',
          content: 'Hi there',
          timestamp: '2024-01-01T00:00:01Z',
          agent_type: 'test',
          metadata: null,
        },
      ];
      const { result } = renderHook(() => useTodoState(messages));

      expect(result.current).toEqual([]);
    });

    it('should derive todos from a single write_todo message', () => {
      const messages: ChatMessage[] = [
        {
          id: '1',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:00Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: [
                { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
                { id: '1.1', content: 'Subtask 1.1', status: 'in_progress', owner: null, details: null },
              ],
            },
          },
        },
      ];

      const { result } = renderHook(() => useTodoState(messages));

      expect(result.current).toHaveLength(2);
      expect(result.current[0].id).toBe('1');
      expect(result.current[1].id).toBe('1.1');
    });

    it('should replace todos when merge=false', () => {
      const messages: ChatMessage[] = [
        {
          id: '1',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:00Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: [{ id: '1', content: 'Task 1', status: 'pending', owner: null, details: null }],
            },
          },
        },
        {
          id: '2',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:01Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: [{ id: '2', content: 'Task 2', status: 'pending', owner: null, details: null }],
            },
          },
        },
      ];

      const { result } = renderHook(() => useTodoState(messages));

      expect(result.current).toHaveLength(1);
      expect(result.current[0].id).toBe('2');
      expect(result.current[0].content).toBe('Task 2');
    });

    it('should merge todos when merge=true', () => {
      const messages: ChatMessage[] = [
        {
          id: '1',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:00Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: [{ id: '1', content: 'Task 1', status: 'pending', owner: null, details: null }],
            },
          },
        },
        {
          id: '2',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:01Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: true,
              todos: [
                { id: '1', content: 'Task 1', status: 'completed', owner: null, details: null },
                { id: '2', content: 'Task 2', status: 'pending', owner: null, details: null },
              ],
            },
          },
        },
      ];

      const { result } = renderHook(() => useTodoState(messages));

      expect(result.current).toHaveLength(2);
      expect(result.current[0].id).toBe('1');
      expect(result.current[0].status).toBe('completed'); // Updated
      expect(result.current[1].id).toBe('2'); // Added
    });

    it('should handle invalid tool input gracefully', () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();

      const messages: ChatMessage[] = [
        {
          id: '1',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:00Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: 'invalid', // Invalid - not an array
            },
          },
        },
        {
          id: '2',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:01Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: [{ id: '1', content: 'Task 1', status: 'pending', owner: null, details: null }],
            },
          },
        },
      ];

      const { result } = renderHook(() => useTodoState(messages));

      expect(result.current).toHaveLength(1);
      expect(result.current[0].id).toBe('1');
      expect(consoleWarnSpy).toHaveBeenCalled();

      consoleWarnSpy.mockRestore();
    });

    it('should recompute when messages change', () => {
      const initialMessages: ChatMessage[] = [
        {
          id: '1',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:00Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: false,
              todos: [{ id: '1', content: 'Task 1', status: 'pending', owner: null, details: null }],
            },
          },
        },
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useTodoState(messages),
        { initialProps: { messages: initialMessages } }
      );

      expect(result.current).toHaveLength(1);

      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        {
          id: '2',
          role: 'TOOL_CALL',
          content: '',
          timestamp: '2024-01-01T00:00:01Z',
          agent_type: 'test',
          metadata: {
            tool_name: 'write_todo',
            tool_input: {
              merge: true,
              todos: [{ id: '2', content: 'Task 2', status: 'pending', owner: null, details: null }],
            },
          },
        },
      ];

      rerender({ messages: updatedMessages });

      expect(result.current).toHaveLength(2);
    });
  });

  describe('mergeTodos', () => {
    it('should update existing todo when ID matches', () => {
      const existing: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
      ];
      const incoming: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'completed', owner: null, details: null },
      ];

      const result = mergeTodos(existing, incoming);

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('completed');
    });

    it('should add new todo in correct hierarchical position', () => {
      const existing: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
        { id: '1.2', content: 'Subtask 1.2', status: 'pending', owner: null, details: null },
      ];
      const incoming: TodoItem[] = [
        { id: '1.1', content: 'Subtask 1.1', status: 'pending', owner: null, details: null },
      ];

      const result = mergeTodos(existing, incoming);

      expect(result).toHaveLength(3);
      expect(result[0].id).toBe('1');
      expect(result[1].id).toBe('1.1'); // Inserted between 1 and 1.2
      expect(result[2].id).toBe('1.2');
    });

    it('should handle multiple incoming todos', () => {
      const existing: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
      ];
      const incoming: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'completed', owner: null, details: null },
        { id: '2', content: 'Task 2', status: 'pending', owner: null, details: null },
        { id: '1.1', content: 'Subtask 1.1', status: 'in_progress', owner: null, details: null },
      ];

      const result = mergeTodos(existing, incoming);

      expect(result).toHaveLength(3);
      expect(result[0].id).toBe('1');
      expect(result[0].status).toBe('completed');
      expect(result[1].id).toBe('1.1');
      expect(result[2].id).toBe('2');
    });

    it('should not mutate original arrays', () => {
      const existing: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
      ];
      const incoming: TodoItem[] = [
        { id: '2', content: 'Task 2', status: 'pending', owner: null, details: null },
      ];

      const originalExistingLength = existing.length;
      const originalIncomingLength = incoming.length;

      mergeTodos(existing, incoming);

      expect(existing).toHaveLength(originalExistingLength);
      expect(incoming).toHaveLength(originalIncomingLength);
    });
  });

  describe('findInsertPosition', () => {
    it('should insert at beginning when ID is smallest', () => {
      const todos: TodoItem[] = [
        { id: '2', content: 'Task 2', status: 'pending', owner: null, details: null },
        { id: '3', content: 'Task 3', status: 'pending', owner: null, details: null },
      ];

      const position = findInsertPosition(todos, '1');

      expect(position).toBe(0);
    });

    it('should insert at end when ID is largest', () => {
      const todos: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
        { id: '2', content: 'Task 2', status: 'pending', owner: null, details: null },
      ];

      const position = findInsertPosition(todos, '3');

      expect(position).toBe(2);
    });

    it('should insert subtask after parent', () => {
      const todos: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
        { id: '2', content: 'Task 2', status: 'pending', owner: null, details: null },
      ];

      const position = findInsertPosition(todos, '1.1');

      expect(position).toBe(1); // After task 1, before task 2
    });

    it('should insert between siblings correctly', () => {
      const todos: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
        { id: '1.1', content: 'Subtask 1.1', status: 'pending', owner: null, details: null },
        { id: '1.3', content: 'Subtask 1.3', status: 'pending', owner: null, details: null },
      ];

      const position = findInsertPosition(todos, '1.2');

      expect(position).toBe(2); // Between 1.1 and 1.3
    });

    it('should handle deeply nested IDs', () => {
      const todos: TodoItem[] = [
        { id: '1', content: 'Task 1', status: 'pending', owner: null, details: null },
        { id: '1.1', content: 'Subtask 1.1', status: 'pending', owner: null, details: null },
        { id: '1.1.1', content: 'Sub-subtask 1.1.1', status: 'pending', owner: null, details: null },
        { id: '1.1.3', content: 'Sub-subtask 1.1.3', status: 'pending', owner: null, details: null },
      ];

      const position = findInsertPosition(todos, '1.1.2');

      expect(position).toBe(3); // Between 1.1.1 and 1.1.3
    });
  });

  describe('compareIds', () => {
    it('should return -1 when first ID is smaller', () => {
      expect(compareIds([1], [2])).toBe(-1);
      expect(compareIds([1, 1], [1, 2])).toBe(-1);
      expect(compareIds([1], [1, 1])).toBe(-1);
    });

    it('should return 1 when first ID is larger', () => {
      expect(compareIds([2], [1])).toBe(1);
      expect(compareIds([1, 2], [1, 1])).toBe(1);
      expect(compareIds([1, 1], [1])).toBe(1);
    });

    it('should return 0 when IDs are equal', () => {
      expect(compareIds([1], [1])).toBe(0);
      expect(compareIds([1, 2], [1, 2])).toBe(0);
      expect(compareIds([1, 2, 3], [1, 2, 3])).toBe(0);
    });

    it('should handle different length arrays', () => {
      expect(compareIds([1], [1, 1])).toBe(-1);
      expect(compareIds([1, 1], [1])).toBe(1);
      expect(compareIds([1, 2], [1, 2, 1])).toBe(-1);
    });

    it('should treat missing parts as 0', () => {
      expect(compareIds([1, 0], [1])).toBe(0);
      expect(compareIds([1], [1, 0])).toBe(0);
    });

    it('should handle complex hierarchical comparisons', () => {
      // 1 < 1.1 < 1.2 < 1.2.1 < 2
      expect(compareIds([1], [1, 1])).toBe(-1);
      expect(compareIds([1, 1], [1, 2])).toBe(-1);
      expect(compareIds([1, 2], [1, 2, 1])).toBe(-1);
      expect(compareIds([1, 2, 1], [2])).toBe(-1);
    });
  });
});
