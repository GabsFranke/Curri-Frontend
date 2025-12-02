"use client";

import React, { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Collapse from '@mui/material/Collapse';
import { useTheme, alpha, Theme } from '@mui/material/styles';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChecklistIcon from '@mui/icons-material/Checklist';
import { TodoItem } from '@/hooks/useTodoState';

export interface TodoPanelProps {
  todos: TodoItem[];
}

/**
 * TodoPanel component displays a persistent, collapsible todo list at the top of the chat interface.
 * 
 * Features:
 * - Collapsed state: Shows active task and progress indicator
 * - Expanded state: Shows all tasks in hierarchical order
 * - Smooth animations for expand/collapse and status changes
 * - Environment-based display (hides technical details in production)
 * 
 * Requirements: 1.1, 1.2, 1.5
 */
export function TodoPanel({ todos }: TodoPanelProps) {
  const theme = useTheme();
  const [isExpanded, setIsExpanded] = useState(false);
  const isDev = process.env.NODE_ENV === 'development';

  // If no todos, don't render anything (Requirement 1.2)
  if (todos.length === 0) {
    return null;
  }

  // Find active task (prioritize in_progress over pending) (Requirement 2.1)
  // This ensures we show the actual work being done (subtask) rather than parent task
  // When multiple tasks are in_progress, prioritize the deepest subtask (most specific work)
  const inProgressTasks = todos.filter(t => t.status === 'in_progress');
  const activeTask = 
    inProgressTasks.length > 0
      ? inProgressTasks.reduce((deepest, current) => {
          const deepestLevel = deepest.id.split('.').length;
          const currentLevel = current.id.split('.').length;
          return currentLevel > deepestLevel ? current : deepest;
        })
      : todos.find(t => t.status === 'pending') ||  // Then try pending
        todos[todos.length - 1];                     // Fallback to last task

  // Calculate progress with parent task context (Requirements 8.1, 8.2)
  // Find the parent task of the active task to show context
  const getParentTask = (taskId: string) => {
    const parts = taskId.split('.');
    if (parts.length === 1) return null; // Top-level task, no parent
    const parentId = parts.slice(0, -1).join('.');
    return todos.find(t => t.id === parentId);
  };
  
  const parentTask = getParentTask(activeTask.id);
  
  // If there's a parent, count only siblings (subtasks of the same parent)
  // Otherwise, count all leaf tasks
  let displayCompleted: number;
  let displayTotal: number;
  let taskContext: string = '';
  
  if (parentTask) {
    // Count siblings (tasks that share the same parent)
    const parentPrefix = `${parentTask.id}.`;
    const siblings = todos.filter(t => 
      t.id.startsWith(parentPrefix) && 
      t.id.split('.').length === parentTask.id.split('.').length + 1
    );
    displayCompleted = siblings.filter(t => t.status === 'completed').length;
    displayTotal = siblings.length;
    taskContext = `Task ${parentTask.id}: `;
  } else {
    // No parent - either flat list or top-level task
    // Count all leaf tasks (tasks with no children)
    const leafTasks = todos.filter(todo => {
      const childPrefix = `${todo.id}.`;
      const hasChildren = todos.some(t => t.id.startsWith(childPrefix));
      return !hasChildren;
    });
    displayCompleted = leafTasks.filter(t => t.status === 'completed').length;
    displayTotal = leafTasks.length;
    
    // If no leaf tasks found, fall back to all tasks
    if (displayTotal === 0) {
      displayCompleted = todos.filter(t => t.status === 'completed').length;
      displayTotal = todos.length;
    }
  }

  const handleToggle = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <Box
      sx={{
        borderBottom: `1px solid ${theme.palette.divider}`,
        backgroundColor: alpha(theme.palette.primary.main, 0.04),
        transition: 'all 0.3s ease-in-out',
      }}
    >
      {/* Header - Always visible, clickable to toggle */}
      <Box
        onClick={handleToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggle();
          }
        }}
        aria-expanded={isExpanded}
        aria-label="Toggle task list"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 1.5,
          cursor: 'pointer',
          '&:hover': {
            backgroundColor: alpha(theme.palette.primary.main, 0.08),
          },
          transition: 'background-color 0.2s ease',
        }}
      >
        <ChecklistIcon
          sx={{
            color: theme.palette.primary.main,
            fontSize: '1.25rem',
          }}
        />

        {/* Collapsed: Show active task (Requirement 2.1, 2.2, 2.3) */}
        {!isExpanded && (
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.875rem',
                color: theme.palette.text.primary,
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {getStatusIcon(activeTask.status)} {activeTask.content}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.75rem',
                color: theme.palette.text.secondary,
              }}
            >
              {taskContext}{displayCompleted}/{displayTotal} {displayTotal === 1 ? 'step' : 'steps'} complete
            </Typography>
          </Box>
        )}

        {/* Expanded: Show title (Requirement 8.1, 8.2) */}
        {isExpanded && (
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.875rem',
                color: theme.palette.text.primary,
                fontWeight: 600,
              }}
            >
              Task Progress
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.75rem',
                color: theme.palette.text.secondary,
              }}
            >
              {taskContext}{displayCompleted}/{displayTotal} {displayTotal === 1 ? 'step' : 'steps'} complete
            </Typography>
          </Box>
        )}

        <IconButton
          size="small"
          sx={{
            color: theme.palette.text.secondary,
            transition: 'transform 0.3s ease',
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
          aria-label={isExpanded ? 'Collapse task list' : 'Expand task list'}
        >
          <ExpandMoreIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Expanded task list (Requirements 3.1, 3.2, 3.3, 3.4) */}
      <Collapse in={isExpanded}>
        <Box sx={{ px: 2, pb: 2 }}>
          {/* Progress summary (Requirements 8.1, 8.2, 8.3, 8.4) */}
          <Box
            sx={{
              mb: 1.5,
              p: 1,
              borderRadius: 1,
              backgroundColor: alpha(theme.palette.background.paper, 0.5),
            }}
          >
            <ProgressSummary todos={todos} />
          </Box>

          {/* Task list */}
          {todos.map((todo, index) => (
            <TodoItemRow
              key={todo.id}
              todo={todo}
              isActive={todo.id === activeTask.id}
              isDev={isDev}
              index={index}
            />
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}

/**
 * ProgressSummary component displays a breakdown of task statuses
 * 
 * Requirements: 8.1, 8.2, 8.3, 8.4
 */
interface ProgressSummaryProps {
  todos: TodoItem[];
}

function ProgressSummary({ todos }: ProgressSummaryProps) {
  const theme = useTheme();

  // Only count leaf tasks (subtasks) for clearer progress indication
  const leafTasks = todos.filter(todo => {
    const childPrefix = `${todo.id}.`;
    const hasChildren = todos.some(t => t.id.startsWith(childPrefix));
    return !hasChildren;
  });
  
  // Use leaf tasks if hierarchy exists, otherwise use all tasks
  const tasksToCount = leafTasks.length > 0 ? leafTasks : todos;

  // Calculate status breakdown (Requirement 8.3)
  const statusCounts = {
    completed: tasksToCount.filter(t => t.status === 'completed').length,
    in_progress: tasksToCount.filter(t => t.status === 'in_progress').length,
    pending: tasksToCount.filter(t => t.status === 'pending').length,
    cancelled: tasksToCount.filter(t => t.status === 'cancelled').length,
  };

  const total = tasksToCount.length;
  const allComplete = statusCounts.completed === total;

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Typography
          variant="caption"
          sx={{
            fontSize: '0.75rem',
            color: theme.palette.success.main,
            fontWeight: 600,
          }}
        >
          ✓ {statusCounts.completed} completed
        </Typography>
        {statusCounts.in_progress > 0 && (
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.75rem',
              color: theme.palette.info.main,
              fontWeight: 600,
            }}
          >
            ⋯ {statusCounts.in_progress} in progress
          </Typography>
        )}
        {statusCounts.pending > 0 && (
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.75rem',
              color: theme.palette.text.secondary,
              fontWeight: 600,
            }}
          >
            ○ {statusCounts.pending} pending
          </Typography>
        )}
        {statusCounts.cancelled > 0 && (
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.75rem',
              color: theme.palette.error.main,
              fontWeight: 600,
            }}
          >
            ✗ {statusCounts.cancelled} cancelled
          </Typography>
        )}
      </Box>

      {/* Success indicator when all complete (Requirement 8.4) */}
      {allComplete && (
        <Typography
          variant="caption"
          sx={{
            fontSize: '0.75rem',
            color: theme.palette.success.main,
            fontWeight: 600,
            display: 'block',
            mt: 0.5,
          }}
        >
          ✓ All tasks completed!
        </Typography>
      )}
    </Box>
  );
}

/**
 * TodoItemRow component displays a single todo item in the expanded view
 * 
 * Features:
 * - Hierarchical indentation based on ID
 * - Status icons with appropriate colors
 * - Strikethrough for completed/cancelled tasks
 * - Shows owner and details in development mode only
 * 
 * Requirements: 3.1, 3.2, 3.3, 3.4, 5.1, 5.2, 5.3, 5.4
 */
interface TodoItemRowProps {
  todo: TodoItem;
  isActive: boolean;
  isDev: boolean;
  index: number;
}

function TodoItemRow({ todo, isActive, isDev }: TodoItemRowProps) {
  const theme = useTheme();
  const indentLevel = getIndentationLevel(todo.id);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        ml: indentLevel * 3,
        py: 0.75,
        px: 1,
        borderRadius: 1,
        backgroundColor: isActive
          ? alpha(theme.palette.primary.main, 0.08)
          : 'transparent',
        // Pulse animation for active task (Requirement 4.4)
        animation: isActive ? 'pulse 2s ease-in-out infinite' : 'none',
        '@keyframes pulse': {
          '0%, 100%': {
            backgroundColor: alpha(theme.palette.primary.main, 0.08),
          },
          '50%': {
            backgroundColor: alpha(theme.palette.primary.main, 0.12),
          },
        },
        // Fade-in animation for new tasks (Requirement 4.2)
        '@keyframes fadeIn': {
          from: {
            opacity: 0,
            transform: 'translateY(-10px)',
          },
          to: {
            opacity: 1,
            transform: 'translateY(0)',
          },
        },
        // Smooth transitions (Requirements 4.1, 4.3, 4.5)
        transition: 'all 0.3s ease',
      }}
    >
      <Typography
        component="span"
        sx={{
          fontSize: '0.875rem',
          fontWeight: 600,
          color: getStatusColor(todo.status, theme),
          lineHeight: 1.5,
          flexShrink: 0,
          mt: 0.25,
        }}
      >
        {getStatusIcon(todo.status)}
      </Typography>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{
            fontSize: '0.8rem',
            color: theme.palette.text.primary,
            lineHeight: 1.5,
            textDecoration:
              todo.status === 'completed' || todo.status === 'cancelled'
                ? 'line-through'
                : 'none',
            opacity:
              todo.status === 'completed' || todo.status === 'cancelled'
                ? 0.7
                : 1,
          }}
        >
          <Typography
            component="span"
            sx={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: theme.palette.text.secondary,
              mr: 0.5,
            }}
          >
            {todo.id}
          </Typography>
          {todo.content}
        </Typography>

        {/* Show owner and details only in dev mode (Requirements 5.1, 5.2, 5.3, 5.4) */}
        {isDev && todo.owner && (
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.7rem',
              color: theme.palette.text.secondary,
              display: 'block',
              mt: 0.25,
            }}
          >
            Owner: {todo.owner}
          </Typography>
        )}
        {isDev && todo.details && (
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.7rem',
              color: theme.palette.text.secondary,
              display: 'block',
              mt: 0.25,
              fontStyle: 'italic',
            }}
          >
            {todo.details}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/**
 * Get status icon for a todo item
 * Requirements: 3.3
 */
function getStatusIcon(status: TodoItem['status']): string {
  const iconMap: Record<TodoItem['status'], string> = {
    pending: '○',
    in_progress: '⋯',
    completed: '✓',
    cancelled: '✗',
  };
  return iconMap[status];
}

/**
 * Get status color for a todo item
 * Requirements: 3.3
 */
function getStatusColor(status: TodoItem['status'], theme: Theme): string {
  const colorMap: Record<TodoItem['status'], string> = {
    pending: theme.palette.text.secondary,
    in_progress: theme.palette.info.main,
    completed: theme.palette.success.main,
    cancelled: theme.palette.error.main,
  };
  return colorMap[status];
}

/**
 * Get indentation level from hierarchical ID
 * Requirements: 3.2
 */
function getIndentationLevel(id: string): number {
  return id.split('.').length - 1;
}
