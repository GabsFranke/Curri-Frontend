import { renderHook } from '@testing-library/react';
import { useIncrementalTasks } from '../useIncrementalTasks';
import { ChatMessage } from '@/components/dashboard/chat/types/chat.types';

describe('useIncrementalTasks', () => {
  const createMessage = (
    id: string,
    role: ChatMessage['role'],
    content: string,
    metadata?: ChatMessage['metadata']
  ): ChatMessage => ({
    id,
    role,
    content,
    timestamp: new Date().toISOString(),
    agent_type: null,
    metadata: metadata || null,
  });

  const createRouteToCall = (
    id: string,
    toolCallId: string,
    next: string,
    userFacingMsg: string,
    prompt?: string
  ): ChatMessage => {
    return createMessage(id, 'TOOL_CALL', '', {
      type: 'tool_call',
      tool_name: 'route_to',
      tool_call_id: toolCallId,
      tool_input: {
        next,
        user_facing_msg: userFacingMsg,
        ...(prompt && { prompt }),
      },
    });
  };

  const createRouteToResult = (
    id: string,
    toolCallId: string
  ): ChatMessage => {
    return createMessage(id, 'TOOL_RESULT', '', {
      type: 'tool_result',
      tool_name: 'route_to',
      tool_call_id: toolCallId,
      tool_output: { next_agent: 'some_agent' },
    });
  };

  describe('initial task creation', () => {
    it('should create a single task when there are no routing boundaries', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Hello'),
        createMessage('2', 'AGENT', 'World'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      expect(result.current).toHaveLength(1);
      expect(result.current[0].title).toBe('Working...');
      expect(result.current[0].messages).toHaveLength(2);
    });

    it('should create multiple tasks when routing boundaries exist', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Task 1'),
        createRouteToCall('2', 'tc1', 'agent2', 'Starting task 2'),
        createRouteToResult('3', 'tc1'),
        createMessage('4', 'AGENT', 'Task 2'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      expect(result.current).toHaveLength(2);
      expect(result.current[0].title).toBe('Working...');
      expect(result.current[1].title).toBe('Starting task 2');
    });

    it('should return empty array for empty messages', () => {
      const { result } = renderHook(() => useIncrementalTasks([]));
      expect(result.current).toEqual([]);
    });
  });

  describe('incremental updates', () => {
    it('should only process new messages when messages array grows', () => {
      const initialMessages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Initial message'),
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      expect(result.current).toHaveLength(1);
      expect(result.current[0].messages).toHaveLength(1);

      // Add new message to same task
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createMessage('2', 'AGENT', 'Second message'),
      ];

      rerender({ messages: updatedMessages });

      expect(result.current).toHaveLength(1);
      expect(result.current[0].messages).toHaveLength(2);
      expect(result.current[0].messages[1].id).toBe('2');
    });

    it('should create new task when routing boundary arrives', () => {
      const initialMessages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Task 1'),
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      expect(result.current).toHaveLength(1);

      // Add routing boundary and new message
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createRouteToCall('2', 'tc1', 'agent2', 'Starting task 2'),
        createRouteToResult('3', 'tc1'),
        createMessage('4', 'AGENT', 'Task 2 message'),
      ];

      rerender({ messages: updatedMessages });

      expect(result.current).toHaveLength(2);
      expect(result.current[0].messages).toHaveLength(1);
      expect(result.current[1].title).toBe('Starting task 2');
      expect(result.current[1].messages).toHaveLength(1);
    });

    it('should handle rapid streaming updates efficiently', () => {
      const initialMessages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Start'),
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      // Simulate 10 rapid message additions
      let currentMessages = [...initialMessages];
      for (let i = 2; i <= 10; i++) {
        currentMessages = [
          ...currentMessages,
          createMessage(`${i}`, 'AGENT', `Message ${i}`),
        ];
        rerender({ messages: currentMessages });
      }

      expect(result.current).toHaveLength(1);
      expect(result.current[0].messages).toHaveLength(10);
    });
  });

  describe('task completion and waiting', () => {
    it('should mark task as complete when routing to __end__', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Working'),
        createRouteToCall('2', 'tc1', '__end__', 'Task completed successfully'),
        createRouteToResult('3', 'tc1'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      expect(result.current).toHaveLength(1);
      expect(result.current[0].completionStatus).toBe('Task completed successfully');
      expect(result.current[0].isWaiting).toBeUndefined();
    });

    it('should mark task as waiting when routing to wait_for_user', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Need input'),
        createRouteToCall('2', 'tc1', 'wait_for_user', 'Waiting for confirmation'),
        createRouteToResult('3', 'tc1'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      expect(result.current).toHaveLength(1);
      expect(result.current[0].completionStatus).toBe('Waiting for confirmation');
      expect(result.current[0].isWaiting).toBe(true);
    });

    it('should handle completion status incrementally', () => {
      const initialMessages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Working'),
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      expect(result.current[0].completionStatus).toBeUndefined();

      // Add completion routing
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createRouteToCall('2', 'tc1', '__end__', 'Done'),
        createRouteToResult('3', 'tc1'),
      ];

      rerender({ messages: updatedMessages });

      expect(result.current[0].completionStatus).toBe('Done');
    });
  });

  describe('metadata extraction', () => {
    it('should extract agent metadata from task messages, not routing boundary', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Starting', {
          agentName: 'supervisor',
          tier: 'supervisor',
          namespace: ['application', 'supervisor'],
        }),
        createMessage('2', 'TOOL_CALL', '', {
          type: 'tool_call',
          tool_name: 'route_to',
          tool_call_id: 'tc1',
          tool_input: {
            next: 'specialist',
            user_facing_msg: 'Need specialist',
            prompt: 'Do this task',
          },
        }),
        createRouteToResult('3', 'tc1'),
        createMessage('4', 'AGENT', 'Working', {
          agentName: 'specialist',
          tier: 'specialist',
          namespace: ['application', 'specialist'],
        }),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      expect(result.current).toHaveLength(2);
      // First task should have supervisor metadata
      expect(result.current[0].agentName).toBe('supervisor');
      expect(result.current[0].tier).toBe('supervisor');
      expect(result.current[0].namespace).toEqual(['application', 'supervisor']);
      // Second task should have specialist metadata
      expect(result.current[1].agentName).toBe('specialist');
      expect(result.current[1].tier).toBe('specialist');
      expect(result.current[1].namespace).toEqual(['application', 'specialist']);
    });

    it('should update metadata as new messages arrive incrementally', () => {
      const initialMessages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Starting', {
          agentName: 'coordinator',
          tier: 'coordinator',
        }),
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      expect(result.current[0].agentName).toBe('coordinator');

      // Add routing and new agent message
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createRouteToCall('2', 'tc1', 'specialist', 'Need specialist'),
        createRouteToResult('3', 'tc1'),
        createMessage('4', 'AGENT', 'Specialist working', {
          agentName: 'specialist',
          tier: 'specialist',
          namespace: ['app', 'specialist'],
        }),
      ];

      rerender({ messages: updatedMessages });

      expect(result.current).toHaveLength(2);
      expect(result.current[1].agentName).toBe('specialist');
      expect(result.current[1].tier).toBe('specialist');
      expect(result.current[1].namespace).toEqual(['app', 'specialist']);
    });
  });

  describe('edge cases', () => {
    it('should handle messages array being replaced (not appended)', () => {
      const initialMessages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Message 1'),
        createMessage('2', 'AGENT', 'Message 2'),
      ];

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      expect(result.current).toHaveLength(1);
      expect(result.current[0].messages).toHaveLength(2);

      // Replace with completely new messages (shorter array)
      const newMessages: ChatMessage[] = [
        createMessage('3', 'AGENT', 'New message'),
      ];

      rerender({ messages: newMessages });

      // When array is replaced (length decreases), state is reset
      // The reset happens in a separate useEffect, so tasks are cleared
      // Then the main effect processes the new messages
      // This results in tasks being rebuilt from the new messages
      expect(result.current).toHaveLength(1);
      expect(result.current[0].messages).toHaveLength(1);
      expect(result.current[0].messages[0].id).toBe('3');
    });

    it('should filter out route_to messages from task messages', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Before routing'),
        createRouteToCall('2', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('3', 'tc1'),
        createMessage('4', 'AGENT', 'After routing'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      expect(result.current).toHaveLength(2);
      // First task should only have message 1
      expect(result.current[0].messages).toHaveLength(1);
      expect(result.current[0].messages[0].id).toBe('1');
      // Second task should only have message 4
      expect(result.current[1].messages).toHaveLength(1);
      expect(result.current[1].messages[0].id).toBe('4');
    });

    it('should handle orphaned route_to call without result', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Starting'),
        createRouteToCall('2', 'tc1', 'specialist', 'Need help'),
        // No result for tc1
        createMessage('3', 'AGENT', 'Continuing'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      // Should create two tasks despite missing result
      expect(result.current).toHaveLength(2);
      expect(result.current[1].messages).toHaveLength(1);
      expect(result.current[1].messages[0].id).toBe('3');
    });

    it('should handle malformed routing boundaries gracefully', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Starting'),
        createMessage('2', 'TOOL_CALL', '', {
          type: 'tool_call',
          tool_name: 'route_to',
          tool_call_id: 'tc1',
          // Missing tool_input
        }),
        createRouteToResult('3', 'tc1'),
        createMessage('4', 'AGENT', 'Continuing'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      // Should handle gracefully - creates new task with fallback title
      expect(result.current).toHaveLength(2);
      expect(result.current[1].title).toBe('Working...'); // Fallback when user_facing_msg is empty
    });

    it('should handle multiple consecutive routing boundaries', () => {
      const messages: ChatMessage[] = [
        createMessage('1', 'AGENT', 'Starting'),
        createRouteToCall('2', 'tc1', 'agent1', 'Task 1'),
        createRouteToResult('3', 'tc1'),
        createRouteToCall('4', 'tc2', 'agent2', 'Task 2'),
        createRouteToResult('5', 'tc2'),
        createRouteToCall('6', 'tc3', 'agent3', 'Task 3'),
        createRouteToResult('7', 'tc3'),
        createMessage('8', 'AGENT', 'Final work'),
      ];

      const { result } = renderHook(() => useIncrementalTasks(messages));

      // Should create 4 tasks (initial + 3 routing boundaries)
      expect(result.current).toHaveLength(4);
      expect(result.current[0].messages[0].id).toBe('1');
      expect(result.current[3].messages[0].id).toBe('8');
    });
  });

  describe('performance characteristics', () => {
    it('should handle large message arrays efficiently', () => {
      // Create 1000 messages
      const messages: ChatMessage[] = Array.from({ length: 1000 }, (_, i) =>
        createMessage(`${i}`, 'AGENT', `Message ${i}`)
      );

      const start = performance.now();
      const { result } = renderHook(() => useIncrementalTasks(messages));
      const duration = performance.now() - start;

      expect(result.current).toHaveLength(1);
      expect(result.current[0].messages).toHaveLength(1000);
      expect(duration).toBeLessThan(100); // Should complete in less than 100ms
    });

    it('should process incremental updates in constant time', () => {
      const initialMessages: ChatMessage[] = Array.from({ length: 100 }, (_, i) =>
        createMessage(`${i}`, 'AGENT', `Message ${i}`)
      );

      const { result, rerender } = renderHook(
        ({ messages }) => useIncrementalTasks(messages),
        { initialProps: { messages: initialMessages } }
      );

      // Add one new message and measure time
      const start = performance.now();
      const updatedMessages = [
        ...initialMessages,
        createMessage('100', 'AGENT', 'New message'),
      ];
      rerender({ messages: updatedMessages });
      const duration = performance.now() - start;

      expect(result.current[0].messages).toHaveLength(101);
      expect(duration).toBeLessThan(10); // Should be very fast (O(1))
    });
  });
});
