/**
 * Tests for MessageGroup streaming and real-time updates
 * 
 * Requirements tested:
 * - 1.5: Auto-collapse previous task when new routing boundary arrives
 * - 2.2: Keep current task expanded during streaming
 * - Task 8: Handle streaming and real-time updates
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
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
  return function MockAgentTaskBlock({ task, isExpanded, isStreaming }: { task: { id: string; title: string; messages: unknown[] }; isExpanded: boolean; isStreaming: boolean }) {
    return (
      <div 
        data-testid={`task-${task.id}`}
        data-expanded={isExpanded}
        data-streaming={isStreaming}
      >
        <div data-testid={`task-title-${task.id}`}>{task.title}</div>
        <div data-testid={`task-messages-${task.id}`}>
          {task.messages.length} messages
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

describe('MessageGroup - Streaming and Real-time Updates', () => {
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

  describe('Requirement: New messages append to current task correctly', () => {
    it('should append new messages to the last task without creating a new task', () => {
      const initialMessages: ChatMessage[] = [
        createAgentMessage('msg1', 'Starting task'),
      ];

      const { rerender } = render(
        <MessageGroup messages={initialMessages} role="AGENT" />
      );

      // Initially one task with one message
      expect(screen.getByTestId('task-messages-task-0')).toHaveTextContent('1 messages');

      // Add more messages to the same task (no routing boundary)
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createAgentMessage('msg2', 'Continuing task'),
        createAgentMessage('msg3', 'Still working'),
      ];

      rerender(<MessageGroup messages={updatedMessages} role="AGENT" />);

      // Should still be one task, now with three messages
      expect(screen.getByTestId('task-messages-task-0')).toHaveTextContent('3 messages');
      
      // Task should still be expanded
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'true');
    });

    it('should keep task expanded when messages are appended during streaming', () => {
      const initialMessages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Starting task 2'),
      ];

      const { rerender } = render(
        <MessageGroup messages={initialMessages} role="AGENT" isStreaming={true} />
      );

      // Task 2 should be expanded
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'true');
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-streaming', 'true');

      // Add more messages to task 2
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createAgentMessage('msg3', 'Continuing task 2'),
        createAgentMessage('msg4', 'Still in task 2'),
      ];

      rerender(<MessageGroup messages={updatedMessages} role="AGENT" isStreaming={true} />);

      // Task 2 should still be expanded (not reset)
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'true');
      expect(screen.getByTestId('task-messages-task-1')).toHaveTextContent('3 messages');
    });
  });

  describe('Requirement: Auto-collapse previous task when new routing boundary arrives', () => {
    it('should auto-collapse previous task when a new routing boundary is crossed', () => {
      const initialMessages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2 message'),
      ];

      const { rerender } = render(
        <MessageGroup messages={initialMessages} role="AGENT" />
      );

      // Initially, task 2 is expanded
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'false');
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'true');

      // Add a new routing boundary (task 3)
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createRouteToCall('call2', 'tc2', 'agent3', 'Task 3'),
        createRouteToResult('result2', 'tc2'),
        createAgentMessage('msg3', 'Task 3 message'),
      ];

      rerender(<MessageGroup messages={updatedMessages} role="AGENT" />);

      // Previous tasks should be collapsed, only task 3 expanded
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'false');
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'false');
      expect(screen.getByTestId('task-task-2')).toHaveAttribute('data-expanded', 'true');
    });

    it('should not reset expanded state when messages are appended without crossing routing boundary', () => {
      const initialMessages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task 1'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Task 2 start'),
      ];

      const { rerender } = render(
        <MessageGroup messages={initialMessages} role="AGENT" />
      );

      // Task 2 is expanded
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'true');

      // Append messages to task 2 (no new routing boundary)
      const updatedMessages: ChatMessage[] = [
        ...initialMessages,
        createAgentMessage('msg3', 'Task 2 continues'),
        createAgentMessage('msg4', 'Task 2 more work'),
      ];

      rerender(<MessageGroup messages={updatedMessages} role="AGENT" />);

      // Task 2 should still be expanded (state not reset)
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'true');
      expect(screen.getByTestId('task-messages-task-1')).toHaveTextContent('3 messages');
    });
  });

  describe('Requirement: Maintain smooth UI transitions without flickering', () => {
    it('should not cause flickering when rapidly appending messages', () => {
      const initialMessages: ChatMessage[] = [
        createAgentMessage('msg1', 'Initial message'),
      ];

      const { rerender } = render(
        <MessageGroup messages={initialMessages} role="AGENT" isStreaming={true} />
      );

      // Simulate rapid message updates (streaming)
      for (let i = 2; i <= 10; i++) {
        const messages = [
          ...initialMessages,
          ...Array.from({ length: i - 1 }, (_, idx) => 
            createAgentMessage(`msg${idx + 2}`, `Message ${idx + 2}`)
          ),
        ];

        rerender(<MessageGroup messages={messages} role="AGENT" isStreaming={true} />);

        // Task should remain expanded throughout
        expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'true');
      }
    });

    it('should handle transition from streaming to non-streaming smoothly', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Task message'),
      ];

      const { rerender } = render(
        <MessageGroup messages={messages} role="AGENT" isStreaming={true} />
      );

      // Initially streaming
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-streaming', 'true');
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'true');

      // Stop streaming
      rerender(<MessageGroup messages={messages} role="AGENT" isStreaming={false} />);

      // Should still be expanded, just not streaming
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-streaming', 'false');
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'true');
    });
  });

  describe('Edge cases', () => {
    it('should handle empty message array', () => {
      const { container } = render(
        <MessageGroup messages={[]} role="AGENT" />
      );

      // Should not crash, should render empty
      expect(container.querySelector('[data-testid^="task-"]')).toBeNull();
    });

    it('should handle single message without routing', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'Single message'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // Should create one task
      expect(screen.getByTestId('task-task-0')).toBeInTheDocument();
      expect(screen.getByTestId('task-task-0')).toHaveAttribute('data-expanded', 'true');
    });

    it('should handle messages arriving out of order', () => {
      const messages: ChatMessage[] = [
        createAgentMessage('msg1', 'First'),
        createRouteToCall('call1', 'tc1', 'agent2', 'Task 2'),
        createRouteToResult('result1', 'tc1'),
        createAgentMessage('msg2', 'Second'),
      ];

      render(<MessageGroup messages={messages} role="AGENT" />);

      // Should still group correctly
      expect(screen.getByTestId('task-task-0')).toBeInTheDocument();
      expect(screen.getByTestId('task-task-1')).toBeInTheDocument();
      expect(screen.getByTestId('task-task-1')).toHaveAttribute('data-expanded', 'true');
    });
  });
});
