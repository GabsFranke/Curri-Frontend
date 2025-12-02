/**
 * Tests for MessageGroup collapse state management
 * 
 * Requirements tested:
 * - 1.5: Auto-collapse previous task when new task arrives
 * - 2.2: Last task expanded by default
 * - 2.3: Completed tasks collapsed by default
 * - 2.4: User toggle interactions
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import MessageGroup from '../MessageGroup';
import { ChatMessage } from '../../../types/chat.types';

// Mock the useToolStateManager hook
jest.mock('@/hooks/useToolStateManager', () => ({
  useToolStateManager: () => ({
    manager: {
      processMessages: jest.fn(),
    },
    getToolState: jest.fn(),
  }),
}));

// Mock child components
jest.mock('../AgentTaskBlock', () => {
  return function MockAgentTaskBlock({ task, isExpanded, onToggleExpand }: { task: { id: string }; isExpanded: boolean; onToggleExpand: () => void }) {
    return (
      <div data-testid={`task-${task.id}`}>
        <button
          data-testid={`toggle-${task.id}`}
          onClick={onToggleExpand}
        >
          {isExpanded ? 'Collapse' : 'Expand'}
        </button>
        <div data-testid={`content-${task.id}`}>
          {isExpanded ? 'Expanded' : 'Collapsed'}
        </div>
      </div>
    );
  };
});

jest.mock('../UserMessage', () => {
  return function MockUserMessage({ message }: { message: { id: string; content: string } }) {
    return <div data-testid={`user-msg-${message.id}`}>{message.content}</div>;
  };
});

jest.mock('../AgentMessage', () => {
  return function MockAgentMessage({ message }: { message: { id: string; content: string } }) {
    return <div data-testid={`agent-msg-${message.id}`}>{message.content}</div>;
  };
});

describe('MessageGroup - Collapse State Management', () => {
  const createRouteToCall = (
    id: string,
    toolCallId: string,
    next: string,
    reasoning: string
  ): ChatMessage => ({
    id,
    role: 'TOOL_CALL',
    content: '',
    timestamp: new Date().toISOString(),
    agent_type: null,
    metadata: {
      tool_name: 'route_to',
      tool_call_id: toolCallId,
      tool_input: {
        next,
        reasoning,
      },
    },
  });

  const createRouteToResult = (
    id: string,
    toolCallId: string
  ): ChatMessage => ({
    id,
    role: 'TOOL_RESULT',
    content: 'Routed successfully',
    timestamp: new Date().toISOString(),
    agent_type: null,
    metadata: {
      tool_call_id: toolCallId,
    },
  });

  const createAgentMessage = (id: string, content: string): ChatMessage => ({
    id,
    role: 'AGENT',
    content,
    timestamp: new Date().toISOString(),
    agent_type: null,
    metadata: null,
  });

  describe('Requirement 2.2: Last task expanded by default', () => {
    it('should expand the last task by default when there is one task', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Hello'),
        createAgentMessage('msg2', 'World'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // The single task should be expanded
      const content = screen.getByTestId('content-task-0');
      expect(content).toHaveTextContent('Expanded');
    });

    it('should expand only the last task when there are multiple tasks', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1 message'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Starting task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2 message'),
        createRouteToCall('call2', 'tc2', 'agent3', 'Starting task 3'),
        createRouteToResult('result2', 'tc2'),
        createAgentMessage('msg3', 'Task 3 message'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // First two tasks should be collapsed
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Collapsed');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Collapsed');
      
      // Last task should be expanded
      expect(screen.getByTestId('content-task-2')).toHaveTextContent('Expanded');
    });
  });

  describe('Requirement 2.3: Completed tasks collapsed by default', () => {
    it('should collapse completed tasks (all except last)', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', '__end__', 'Task 1 complete'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2'),
        createRouteToCall('call2', 'tc2', '__end__', 'Task 2 complete'),
        createRouteToResult('result2', 'tc2'),
        createAgentMessage('msg3', 'Task 3'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // Completed tasks should be collapsed
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Collapsed');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Collapsed');
      
      // Current task should be expanded
      expect(screen.getByTestId('content-task-2')).toHaveTextContent('Expanded');
    });
  });

  describe('Requirement 2.4: User toggle interactions', () => {
    it('should toggle task expansion when user clicks toggle button', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // Initially, first task is collapsed, second is expanded
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Collapsed');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Expanded');

      // Click to expand first task
      fireEvent.click(screen.getByTestId('toggle-task-0'));
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Expanded');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Expanded');

      // Click to collapse first task again
      fireEvent.click(screen.getByTestId('toggle-task-0'));
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Collapsed');

      // Click to collapse second task
      fireEvent.click(screen.getByTestId('toggle-task-1'));
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Collapsed');
    });

    it('should allow multiple tasks to be expanded simultaneously', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2'),
        createRouteToCall('call2', 'tc2', 'agent3', 'Task 3'),
        createRouteToResult('result2', 'tc2'),
        createAgentMessage('msg3', 'Task 3'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // Expand all tasks
      fireEvent.click(screen.getByTestId('toggle-task-0'));
      fireEvent.click(screen.getByTestId('toggle-task-1'));

      // All tasks should be expanded
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Expanded');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Expanded');
      expect(screen.getByTestId('content-task-2')).toHaveTextContent('Expanded');
    });
  });

  describe('Requirement 1.5: Auto-collapse previous task when new task arrives', () => {
    it('should auto-collapse previous tasks when tasks array changes', () => {
      const initialMessages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2'),
      ];

      const { rerender } = render(
        <MessageGroup messages={initialMessages} role="AGENT" />
      );

      // Initially, task 1 is collapsed, task 2 is expanded
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Collapsed');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Expanded');

      // User expands task 1
      fireEvent.click(screen.getByTestId('toggle-task-0'));
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Expanded');

      // New task arrives
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createRouteToCall('call2', 'tc2', 'agent3', 'Task 3'),
        createRouteToResult('result2', 'tc2'),
        createAgentMessage('msg3', 'Task 3'),
      ];

      rerender(<MessageGroup messages={updatedMessages} role="AGENT" />);

      // Previous tasks should be auto-collapsed, only last task expanded
      expect(screen.getByTestId('content-task-0')).toHaveTextContent('Collapsed');
      expect(screen.getByTestId('content-task-1')).toHaveTextContent('Collapsed');
      expect(screen.getByTestId('content-task-2')).toHaveTextContent('Expanded');
    });
  });

  describe('Requirement 3.5: Fallback to flat message list if grouping fails', () => {
    it('should render flat message list when messages array is empty', () => {
      const messages: ChatMessage[] = [];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // Should render without errors (no tasks, no messages)
      expect(screen.queryByTestId(/task-/)).not.toBeInTheDocument();
    });

    it('should handle gracefully when task grouping produces tasks normally', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Message 1'),
        createAgentMessage('msg2', 'Message 2'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // When grouping produces a single task with all messages,
      // messages should be rendered within that task
      expect(screen.getByTestId('task-task-0')).toBeInTheDocument();
    });

    it('should not crash when rendering with various message types', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Agent message'),
        {
          id: 'user1',
          role: 'USER',
          content: 'User message',
          timestamp: new Date().toISOString(),
          agent_type: null,
          metadata: null,
        } as ChatMessage,
        createAgentMessage('msg2', 'Another agent message'),
      ];

      // Should not throw
      expect(() => {
        render(<MessageGroup messages={messages} role="AGENT" />);
      }).not.toThrow();

      // User message should be rendered outside tasks
      expect(screen.getByTestId('user-msg-user1')).toBeInTheDocument();
    });
  });
});
