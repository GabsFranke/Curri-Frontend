"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { ChatMessage, AgentTask } from "../../types/chat.types";
import UserMessage from "./UserMessage";
import AgentMessage from "./AgentMessage";
import LegacySystemMessage from "./LegacySystemMessage";
import SummaryMessage from "./SummaryMessage";
import ErrorMessage from "./ErrorMessage";
import ActiveContextMessage from "./ActiveContextMessage";
import AgentTaskBlock from "./AgentTaskBlock";
import { useToolStateManager } from "@/hooks/useToolStateManager";
import { useIncrementalTasks } from "@/hooks/useIncrementalTasks";

export interface MessageGroupProps {
  messages: ChatMessage[];
  role: ChatMessage["role"];
  showTimestamp?: boolean;
  isStreaming?: boolean;
  showAvatar?: boolean;
  allMessages?: ChatMessage[]; // All messages for tool call/result linking
  groupStartIndex?: number; // Absolute index of first message in this group within allMessages
  tasks?: AgentTask[]; // Pre-computed tasks from parent (optional, will compute if not provided)
}

const MessageGroup: React.FC<MessageGroupProps> = ({
  messages,
  role: _role, // Used for type checking but not in implementation
  showTimestamp = true,
  isStreaming = false,
  showAvatar = false,
  allMessages = messages, // Default to group messages if not provided
  groupStartIndex = 0, // Default to 0 if not provided
  tasks: providedTasks, // Pre-computed tasks from parent (optional)
}) => {
  const theme = useTheme();
  const { manager } = useToolStateManager();

  // Process all messages to register tool calls
  React.useEffect(() => {
    manager.processMessages(allMessages);
  }, [allMessages, manager]);

  // Use pre-computed tasks if provided (more efficient), otherwise compute them
  // Group messages into tasks based on routing boundaries using incremental processing
  // Only group agent messages - user messages are always rendered outside tasks
  const shouldGroupIntoTasks =
    messages.length > 0 && messages[0].role !== "USER";
  const computedTasks = useIncrementalTasks(
    providedTasks ? [] : shouldGroupIntoTasks ? allMessages : []
  );
  const tasks = providedTasks || computedTasks;

  // Manage collapse state for tasks
  // Last task is expanded by default, all others are collapsed
  const [expandedTasks, setExpandedTasks] = React.useState<Set<string>>(() => {
    if (tasks.length > 0) {
      return new Set([tasks[tasks.length - 1].id]);
    }
    return new Set();
  });

  // Track task count and last task ID to detect when new tasks are added
  const prevTaskCountRef = React.useRef(tasks.length);
  const prevLastTaskIdRef = React.useRef(
    tasks.length > 0 ? tasks[tasks.length - 1].id : null
  );

  // Update expanded state when a NEW task arrives (not when messages are appended to existing tasks)
  const taskCount = tasks.length;
  const lastTaskId = tasks[tasks.length - 1]?.id;

  React.useEffect(() => {
    if (taskCount === 0) {
      setExpandedTasks(new Set());
      prevTaskCountRef.current = 0;
      prevLastTaskIdRef.current = null;
      return;
    }

    const currentTaskCount = taskCount;
    const currentLastTaskId = lastTaskId;
    const prevTaskCount = prevTaskCountRef.current;
    const prevLastTaskId = prevLastTaskIdRef.current;

    // Only reset expanded state if:
    // 1. A new task was added (task count increased), OR
    // 2. The last task ID changed (routing boundary crossed)
    const newTaskAdded = currentTaskCount > prevTaskCount;
    const lastTaskChanged = currentLastTaskId !== prevLastTaskId;

    if (newTaskAdded || lastTaskChanged) {
      // Auto-collapse all previous tasks, expand only the last task
      setExpandedTasks(new Set([currentLastTaskId]));

      // Update refs immediately after state change
      prevTaskCountRef.current = currentTaskCount;
      prevLastTaskIdRef.current = currentLastTaskId;
    }
  }, [taskCount, lastTaskId]);

  // Ensure the last task is always expanded during streaming
  React.useEffect(() => {
    if (isStreaming && tasks.length > 0) {
      const lastTask = tasks[tasks.length - 1];
      setExpandedTasks((prev) => {
        if (!prev.has(lastTask.id)) {
          return new Set([...prev, lastTask.id]);
        }
        return prev;
      });
    }
  }, [isStreaming, tasks.length, tasks]);

  const handleToggleTask = (taskId: string) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  // Helper to identify messages that should be rendered
  const shouldRenderMessage = (message: ChatMessage): boolean => {
    // Always filter out route_to tool calls and results - they're internal routing only
    if (message.metadata?.tool_name === "route_to") {
      return false;
    }

    // Filter out route_to tool results by checking if they match a route_to call
    if (
      message.role === "TOOL_RESULT" ||
      message.metadata?.type === "tool_result"
    ) {
      const toolCallId = String(message.metadata?.tool_call_id);
      const matchingCall = allMessages.find(
        (m) =>
          String(m.metadata?.tool_call_id || m.id) === toolCallId &&
          m.metadata?.tool_name === "route_to"
      );
      if (matchingCall) {
        return false;
      }
    }

    // When no tasks exist, render all non-route_to messages
    if (tasks.length === 0) {
      return true;
    }

    // When tasks exist, only render messages outside tasks
    // User messages are always outside tasks
    if (message.role === "USER") {
      return true;
    }

    // Check if this message is in any task
    const isInTask = tasks.some((task) =>
      task.messages.some((taskMsg: ChatMessage) => taskMsg.id === message.id)
    );

    return !isInTask;
  };

  const renderMessage = (
    message: ChatMessage,
    index: number,
    isLast: boolean
  ) => {
    const commonProps = {
      message,
      showTimestamp: showTimestamp && isLast,
      isLastInGroup: isLast,
    };

    switch (message.role) {
      case "USER":
        return <UserMessage key={message.id || index} {...commonProps} />;
      case "AGENT":
        // Check if this agent message has a context change event
        const hasContextEvent =
          message.metadata?.contextChangeEvent === true &&
          message.metadata?.context;

        return (
          <React.Fragment key={message.id || index}>
            {hasContextEvent && message.metadata?.context && (
              <Box sx={{ mb: 1.5 }}>
                <ActiveContextMessage
                  context={message.metadata.context}
                  previousContext={message.metadata.previousContext}
                  timestamp={message.timestamp}
                  showTimestamp={false}
                />
              </Box>
            )}
            <AgentMessage
              message={message}
              showTimestamp={commonProps.showTimestamp}
              isLastInGroup={commonProps.isLastInGroup}
              showAvatar={false} // Avatar is handled at the group level
              elapsedTime={isLast ? message.elapsed_time : undefined}
              creditsUsed={isLast ? message.credits_used : undefined}
            />
          </React.Fragment>
        );
      case "SYSTEM":
        // Check if this is a context change event
        if (message.metadata?.contextChangeEvent && message.metadata?.context) {
          return (
            <ActiveContextMessage
              key={message.id || index}
              context={message.metadata.context}
              previousContext={message.metadata.previousContext}
              timestamp={message.timestamp}
              showTimestamp={showTimestamp && isLast}
            />
          );
        }

        // Check if this is a summary message
        if (message.agent_type === "summarizer") {
          // Determine state based on message status and content
          let summaryState: "loading" | "success" | "error" = "success";
          if (message.status === "pending") {
            summaryState = "loading";
          } else {
            // Check content for error indicators
            const contentStr =
              typeof message.content === "string"
                ? message.content
                : (message.content?.error as string) || "";
            if (
              contentStr.includes("Failed to summarize") ||
              contentStr.includes("Error:")
            ) {
              summaryState = "error";
            }
          }

          return (
            <SummaryMessage
              key={message.id || index}
              message={message}
              showTimestamp={showTimestamp && isLast}
              state={summaryState}
            />
          );
        }

        return (
          <LegacySystemMessage
            key={message.id || index}
            message={message}
            showTimestamp={showTimestamp && isLast}
          />
        );
      case "ERROR":
        return (
          <ErrorMessage
            key={message.id || index}
            message={message}
            showTimestamp={showTimestamp && isLast}
          />
        );
      case "TOOL_CALL":
      case "TOOL_RESULT":
        // These should be handled as tool interactions, but if they end up here as orphaned messages
        const toolContent =
          typeof message.content === "string"
            ? message.content
            : (message.content?.output as string) ||
              (message.content?.error as string) ||
              "[Tool interaction]";

        return (
          <LegacySystemMessage
            key={message.id || index}
            message={{
              ...message,
              content: `${message.role}: ${toolContent}`,
            }}
            showTimestamp={showTimestamp && isLast}
          />
        );
      default:
        console.warn(
          "Unknown message role in MessageGroup:",
          message.role,
          message
        );
        const unknownContent =
          typeof message.content === "string"
            ? message.content
            : "[Complex content - see console]";

        return (
          <Box
            key={message.id || index}
            sx={{ my: 1, p: 1, bgcolor: "grey.300", borderRadius: 1 }}
          >
            <LegacySystemMessage
              message={{
                ...message,
                content: `Unsupported message role: ${message.role}. Content: ${unknownContent}`,
              }}
            />
          </Box>
        );
    }
  };

  // Determine if this group contains agent-related messages
  const isAgentGroup =
    messages.length > 0 &&
    ["AGENT", "TOOL_CALL", "TOOL_RESULT"].includes(messages[0].role);

  return (
    <Box
      sx={{
        opacity: isStreaming ? 0.8 : 1,
        transition: "opacity 0.2s ease-in-out",
      }}
    >
      {/* Agent avatar - positioned at the top of the group */}
      {showAvatar && isAgentGroup && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            mb: 1.5,
            gap: 1,
          }}
        >
          <Box
            sx={{
              position: "relative",
              width: 28,
              height: 28,
              borderRadius: theme.spacing(2),
              padding: "2px",
              background: `conic-gradient(from 0deg, ${theme.palette.primary.main}, ${theme.palette.primary.light}, ${theme.palette.primary.dark}, ${theme.palette.primary.main})`,
              animation: "rotateBorder 3s linear infinite",
              "@keyframes rotateBorder": {
                "0%": {
                  transform: "rotate(0deg)",
                },
                "100%": {
                  transform: "rotate(360deg)",
                },
              },
            }}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                width: "100%",
                height: "100%",
                borderRadius: "inherit",
                background:
                  theme.palette.mode === "light"
                    ? `linear-gradient(45deg, ${theme.palette.primary.main}, ${theme.palette.primary.dark}, ${theme.palette.primary.main})`
                    : `linear-gradient(45deg, ${theme.palette.primary.main}, ${theme.palette.primary.light}, ${theme.palette.primary.main})`,
                backgroundSize: "200% 200%",
                animation:
                  "gradientShift 4s ease-in-out infinite, counterRotate 3s linear infinite",
                color: theme.palette.primary.contrastText,
                boxShadow:
                  theme.palette.mode === "light"
                    ? `0 2px 8px ${theme.palette.primary.main}30`
                    : `0 2px 8px ${theme.palette.primary.main}40`,
                "@keyframes gradientShift": {
                  "0%": {
                    backgroundPosition: "0% 50%",
                  },
                  "50%": {
                    backgroundPosition: "100% 50%",
                  },
                  "100%": {
                    backgroundPosition: "0% 50%",
                  },
                },
                "@keyframes counterRotate": {
                  "0%": {
                    transform: "rotate(0deg)",
                  },
                  "100%": {
                    transform: "rotate(-360deg)",
                  },
                },
              }}
            >
              <Typography
                variant="h6"
                sx={{ fontSize: "0.9rem", fontWeight: "bold" }}
              >
                C
              </Typography>
            </Box>
          </Box>
        </Box>
      )}

      {/* Messages container */}
      <Box sx={{ ml: showAvatar && isAgentGroup ? 0 : 0 }}>
        {/* Fallback: If task grouping failed or returned no tasks, render flat message list */}
        {tasks.length === 0
          ? messages.map((message, messageIndex) =>
              renderMessage(
                message,
                messageIndex,
                messageIndex === messages.length - 1
              )
            )
          : /* Render messages and task blocks in order */
            messages.map((message, messageIndex) => {
              // Calculate absolute index of this message in the full message stream
              const absoluteIndex = groupStartIndex + messageIndex;

              // Check if this message is the start of a task
              const taskAtThisPosition = tasks.find(
                (task) => task.startIndex === absoluteIndex
              );

              return (
                <React.Fragment key={message.id || `msg-${messageIndex}`}>
                  {/* Render task block if this is the start of a task */}
                  {taskAtThisPosition && (
                    <AgentTaskBlock
                      task={taskAtThisPosition}
                      isExpanded={expandedTasks.has(taskAtThisPosition.id)}
                      onToggleExpand={() =>
                        handleToggleTask(taskAtThisPosition.id)
                      }
                      isStreaming={isStreaming}
                      showTimestamp={showTimestamp}
                      allMessages={allMessages}
                    />
                  )}

                  {/* Render message if it should be shown (filters route_to, respects task grouping) */}
                  {shouldRenderMessage(message) &&
                    renderMessage(
                      message,
                      messageIndex,
                      messageIndex === messages.length - 1
                    )}
                </React.Fragment>
              );
            })}
      </Box>
    </Box>
  );
};

export default MessageGroup;
