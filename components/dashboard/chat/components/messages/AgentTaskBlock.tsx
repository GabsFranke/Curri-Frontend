"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import { useTheme, alpha } from "@mui/material/styles";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PauseCircleIcon from "@mui/icons-material/PauseCircle";
import { AgentTask, ChatMessage } from "../../types/chat.types";
import AgentMessage from "./AgentMessage";
import ToolInteraction from "./ToolInteraction";
import LegacySystemMessage from "./LegacySystemMessage";
import ErrorMessage from "./ErrorMessage";
import MessageMetadata from "./MessageMetadata";
import { useToolStateManager } from "@/hooks/useToolStateManager";

/**
 * Props for the AgentTaskBlock component
 */
export interface AgentTaskBlockProps {
  task: AgentTask;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isStreaming?: boolean;
  showTimestamp?: boolean;
  allMessages?: ChatMessage[]; // All messages for tool call/result linking
}

/**
 * Development mode metadata panel component
 * Only visible when NODE_ENV === 'development'
 */
const DevMetadataPanel: React.FC<{
  agentName?: string;
  tier?: string;
  namespace?: string[];
  prompt?: string;
}> = ({ agentName, tier, namespace, prompt }) => {
  const theme = useTheme();
  const [isPromptExpanded, setIsPromptExpanded] = React.useState(false);

  // Only render in development mode
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  return (
    <Box
      sx={{
        mt: 1,
        p: 1.5,
        borderRadius: 1,
        backgroundColor: alpha(theme.palette.warning.main, 0.05),
        border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`,
      }}
    >
      <Typography
        variant="caption"
        sx={{
          fontSize: "0.65rem",
          fontWeight: 600,
          color: theme.palette.warning.main,
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          display: "block",
        }}
      >
        Development Metadata
      </Typography>

      {agentName && (
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.7rem",
              color: theme.palette.text.secondary,
            }}
          >
            <strong>Agent:</strong> {agentName}
          </Typography>
        </Box>
      )}

      {tier && (
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.7rem",
              color: theme.palette.text.secondary,
            }}
          >
            <strong>Tier:</strong> {tier}
          </Typography>
        </Box>
      )}

      {namespace && namespace.length > 0 && (
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.7rem",
              color: theme.palette.text.secondary,
            }}
          >
            <strong>Namespace:</strong> {namespace.join(" → ")}
          </Typography>
        </Box>
      )}

      {prompt && (
        <Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.7rem",
                fontWeight: 600,
                color: theme.palette.text.secondary,
              }}
            >
              Prompt
            </Typography>
            <IconButton
              size="small"
              onClick={() => setIsPromptExpanded(!isPromptExpanded)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsPromptExpanded(!isPromptExpanded);
                }
              }}
              aria-label={
                isPromptExpanded ? "Collapse prompt" : "Expand prompt"
              }
              aria-expanded={isPromptExpanded}
              aria-controls="dev-prompt-content"
              sx={{
                p: 0.25,
                color: theme.palette.text.secondary,
                "&:focus": {
                  outline: `2px solid ${theme.palette.warning.main}`,
                  outlineOffset: "2px",
                },
                "&:focus:not(:focus-visible)": {
                  outline: "none",
                },
                "&:focus-visible": {
                  outline: `2px solid ${theme.palette.warning.main}`,
                  outlineOffset: "2px",
                },
              }}
            >
              {isPromptExpanded ? (
                <ExpandLessIcon fontSize="small" />
              ) : (
                <ExpandMoreIcon fontSize="small" />
              )}
            </IconButton>
          </Box>
          <Collapse in={isPromptExpanded}>
            <Box
              id="dev-prompt-content"
              component="pre"
              role="region"
              aria-label="Development prompt content"
              sx={{
                p: 1,
                backgroundColor: alpha(theme.palette.text.primary, 0.03),
                fontSize: "0.7rem",
                overflowX: "auto",
                maxHeight: "200px",
                color: theme.palette.text.primary,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                fontFamily: "monospace",
                borderRadius: 0.5,
                border: `1px solid ${alpha(theme.palette.text.primary, 0.08)}`,
              }}
            >
              {prompt}
            </Box>
          </Collapse>
        </Box>
      )}
    </Box>
  );
};

/**
 * AgentTaskBlock component displays a collapsible container for agent task messages.
 *
 * This component groups messages between routing boundaries into logical task blocks,
 * showing the task title from routing reasoning and providing expand/collapse functionality.
 *
 * Requirements: 1.2, 2.1, 2.5, 6.1, 6.2, 6.3
 */
const AgentTaskBlock: React.FC<AgentTaskBlockProps> = React.memo(
  ({
    task,
    isExpanded,
    onToggleExpand,
    isStreaming = false,
    showTimestamp = true,
    allMessages = [],
  }) => {
    const theme = useTheme();
    const { getToolState } = useToolStateManager();

    // Get cumulative elapsed time and credits from the last message in the task
    // Backend sends cumulative values, so we just need the last message's data
    const { totalElapsedTime, totalCreditsUsed } = React.useMemo(() => {
      const lastMessage = task.messages[task.messages.length - 1];
      return {
        totalElapsedTime: lastMessage?.elapsed_time ?? null,
        totalCreditsUsed: lastMessage?.credits_used ?? null,
      };
    }, [task.messages]);

    // Ref for managing focus
    const taskHeaderRef = React.useRef<HTMLDivElement>(null);

    // Ref for live region announcements
    const liveRegionRef = React.useRef<HTMLDivElement>(null);

    // Track previous expanded state for announcements
    const prevExpandedRef = React.useRef<boolean>(isExpanded);

    // Announce state changes to screen readers
    React.useEffect(() => {
      if (prevExpandedRef.current !== isExpanded && liveRegionRef.current) {
        const announcement = isExpanded
          ? `Task expanded: ${task.title}`
          : `Task collapsed: ${task.title}`;
        liveRegionRef.current.textContent = announcement;

        // Clear announcement after a short delay
        const timer = setTimeout(() => {
          if (liveRegionRef.current) {
            liveRegionRef.current.textContent = "";
          }
        }, 1000);

        prevExpandedRef.current = isExpanded;

        return () => clearTimeout(timer);
      }
    }, [isExpanded, task.title]);

    // Announce completion status changes
    React.useEffect(() => {
      if (task.completionStatus && liveRegionRef.current) {
        const announcement = `Task completed: ${task.completionStatus}`;
        liveRegionRef.current.textContent = announcement;

        const timer = setTimeout(() => {
          if (liveRegionRef.current) {
            liveRegionRef.current.textContent = "";
          }
        }, 1000);

        return () => clearTimeout(timer);
      }
    }, [task.completionStatus]);

    // Announce waiting status changes
    React.useEffect(() => {
      if (task.isWaiting && liveRegionRef.current) {
        const announcement = `Task waiting: ${
          task.completionStatus || "Waiting for user input"
        }`;
        liveRegionRef.current.textContent = announcement;

        const timer = setTimeout(() => {
          if (liveRegionRef.current) {
            liveRegionRef.current.textContent = "";
          }
        }, 1000);

        return () => clearTimeout(timer);
      }
    }, [task.isWaiting, task.completionStatus]);

    // Render individual message based on type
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
        case "AGENT":
          return (
            <AgentMessage
              key={message.id || index}
              {...commonProps}
              showAvatar={false}
              // Don't show metadata here - it's shown at task level
              elapsedTime={undefined}
              creditsUsed={undefined}
            />
          );
        case "TOOL_CALL":
          // Check if this is a tool call that should be rendered as interaction
          const toolCallId = String(
            message.metadata?.tool_call_id || message.id
          );
          const toolResult = allMessages.find(
            (msg) =>
              (msg.metadata?.type === "tool_result" ||
                msg.role === "TOOL_RESULT") &&
              String(msg.metadata?.tool_call_id) === toolCallId
          );

          if (toolResult) {
            const toolState = getToolState(toolCallId);
            let state: "loading" | "success" | "error" = "loading";

            const contentToCheck =
              typeof toolResult.content === "string"
                ? toolResult.content
                : JSON.stringify(toolResult.content || {});

            const hasError =
              contentToCheck.toLowerCase().includes("error") ||
              toolResult.metadata?.status === "error";

            state = hasError ? "error" : "success";

            // Override with tool state if available
            if (toolState) {
              state = toolState.state;
            }

            return (
              <ToolInteraction
                key={message.id || index}
                toolCall={message}
                toolResult={toolResult}
                state={state}
                showTimestamp={showTimestamp && isLast}
                showAvatar={false}
                isLastInGroup={isLast}
                // Don't show metadata here - it's shown at task level
                elapsedTime={undefined}
                creditsUsed={undefined}
              />
            );
          }

        case "TOOL_RESULT":
          // Skip standalone tool results (they should be paired with tool calls)
          return null;
        case "SYSTEM":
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
        default:
          return null;
      }
    };

    // Generate descriptive aria-label based on task state
    const getAriaLabel = () => {
      let label = `${isExpanded ? "Collapse" : "Expand"} task: ${task.title}`;

      if (task.completionStatus) {
        label += `. Status: Complete - ${task.completionStatus}`;
      } else if (task.isWaiting) {
        label += `. Status: Waiting for user input`;
      } else if (isStreaming) {
        label += `. Status: In progress`;
      }

      return label;
    };

    return (
      <Box
        component="section"
        aria-label={`Task: ${task.title}`}
        sx={{
          width: "100%",
          mb: 2.5,
          opacity: 1,
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {/* Screen reader live region for announcements */}
        <div
          ref={liveRegionRef}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style={{
            position: "absolute",
            left: "-10000px",
            width: "1px",
            height: "1px",
            overflow: "hidden",
          }}
        />

        {/* Unified task container */}
        <Box
          sx={{
            borderRadius: { xs: 1.5, sm: 2 },
            backgroundColor: alpha(theme.palette.background.paper, 0.08),
            border: `2px solid ${alpha(theme.palette.primary.main, 0.2)}`,
            borderLeft: `2px solid ${theme.palette.primary.main}`,
            transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
            boxShadow: `0 2px 8px ${alpha(
              theme.palette.primary.main,
              0.12
            )}, inset 0 1px 0 ${alpha(theme.palette.common.white, 0.1)}`,
            position: "relative",
            overflow: "hidden",
            // Add subtle gradient overlay
            "&::before": {
              content: '""',
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "100%",
              background: `linear-gradient(135deg, ${alpha(
                theme.palette.primary.main,
                0.03
              )} 0%, transparent 50%)`,
              pointerEvents: "none",
            },
            // Add subtle pulse animation when streaming
            ...(isStreaming &&
              isExpanded && {
                animation: "streamingPulse 2s ease-in-out infinite",
                "@keyframes streamingPulse": {
                  "0%, 100%": {
                    borderLeftColor: theme.palette.primary.main,
                    boxShadow: `0 2px 8px ${alpha(
                      theme.palette.primary.main,
                      0.12
                    )}, inset 0 1px 0 ${alpha(
                      theme.palette.common.white,
                      0.1
                    )}`,
                  },
                  "50%": {
                    borderLeftColor: theme.palette.primary.light,
                    boxShadow: `0 3px 12px ${alpha(
                      theme.palette.primary.main,
                      0.2
                    )}, inset 0 1px 0 ${alpha(
                      theme.palette.common.white,
                      0.1
                    )}`,
                  },
                },
              }),
            "&:hover": {
              borderColor: alpha(theme.palette.primary.main, 0.3),
              borderLeftColor: theme.palette.primary.main,
              boxShadow: `0 3px 12px ${alpha(
                theme.palette.primary.main,
                0.16
              )}, inset 0 1px 0 ${alpha(theme.palette.common.white, 0.15)}`,
              transform: "translateY(-1px)",
            },
          }}
        >
          {/* Task header with title and toggle button */}
          <Box
            ref={taskHeaderRef}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              p: 1,
              cursor: "pointer",
              transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
              "&:hover": {
                backgroundColor: alpha(theme.palette.primary.main, 0.04),
              },
              "&:active": {
                backgroundColor: alpha(theme.palette.primary.main, 0.08),
              },
              "&:focus": {
                outline: `2px solid ${theme.palette.primary.main}`,
                outlineOffset: "-2px",
              },
              "&:focus:not(:focus-visible)": {
                outline: "none",
              },
              "&:focus-visible": {
                outline: `2px solid ${theme.palette.primary.main}`,
                outlineOffset: "-2px",
              },
            }}
            onClick={onToggleExpand}
            role="button"
            aria-expanded={isExpanded}
            aria-label={getAriaLabel()}
            aria-controls={`task-content-${task.id}`}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onToggleExpand();
              }
            }}
          >
            <Box sx={{ flex: 1, mr: 1, minWidth: 0 }}>
              <Typography
                variant="body2"
                sx={{
                  fontSize: { xs: "0.8125rem", sm: "0.875rem" },
                  fontWeight: 600,
                  color: theme.palette.text.primary,
                  lineHeight: 1.4,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  display: "-webkit-box",
                  WebkitLineClamp: isExpanded ? "unset" : 2,
                  WebkitBoxOrient: "vertical",
                }}
              >
                {task.title}
              </Typography>

              {/* Completion status */}
              {task.completionStatus && (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.5,
                    mt: 0.75,
                    animation: "fadeIn 0.3s ease-in-out",
                    "@keyframes fadeIn": {
                      from: { opacity: 0, transform: "translateY(-4px)" },
                      to: { opacity: 1, transform: "translateY(0)" },
                    },
                  }}
                >
                  <CheckCircleIcon
                    sx={{
                      fontSize: { xs: "0.8125rem", sm: "0.875rem" },
                      color: theme.palette.success.main,
                    }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: { xs: "0.6875rem", sm: "0.75rem" },
                      color: theme.palette.success.main,
                      fontWeight: 500,
                      lineHeight: 1.3,
                    }}
                  >
                    Complete: {task.completionStatus}
                  </Typography>
                </Box>
              )}

              {/* Waiting status */}
              {task.isWaiting && (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.5,
                    mt: 0.75,
                    animation: "pulse 2s ease-in-out infinite",
                    "@keyframes pulse": {
                      "0%, 100%": { opacity: 1 },
                      "50%": { opacity: 0.7 },
                    },
                  }}
                >
                  <PauseCircleIcon
                    sx={{
                      fontSize: { xs: "0.8125rem", sm: "0.875rem" },
                      color: theme.palette.warning.main,
                    }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: { xs: "0.6875rem", sm: "0.75rem" },
                      color: theme.palette.warning.main,
                      fontWeight: 500,
                      lineHeight: 1.3,
                    }}
                  >
                    Waiting: {task.completionStatus || "Waiting for user input"}
                  </Typography>
                </Box>
              )}
            </Box>

            {/* Toggle button */}
            <IconButton
              size="small"
              sx={{
                color: theme.palette.text.secondary,
                p: { xs: 0.5, sm: 0.75 },
                ml: 0.5,
                transition: "all 0.2s ease-in-out",
                transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                "&:hover": {
                  backgroundColor: alpha(theme.palette.primary.main, 0.1),
                  color: theme.palette.primary.main,
                },
                "&:focus": {
                  outline: `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: "2px",
                },
                "&:focus:not(:focus-visible)": {
                  outline: "none",
                },
                "&:focus-visible": {
                  outline: `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: "2px",
                },
              }}
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleExpand();
                }
              }}
              aria-label={`${isExpanded ? "Collapse" : "Expand"} task: ${
                task.title
              }`}
              aria-expanded={isExpanded}
              aria-controls={`task-content-${task.id}`}
              tabIndex={-1}
            >
              <ExpandMoreIcon fontSize="small" />
            </IconButton>
          </Box>

          {/* Collapsible task content */}
          <Collapse in={isExpanded} timeout={200} unmountOnExit>
            <Box
              id={`task-content-${task.id}`}
              role="region"
              aria-label={`Content for task: ${task.title}`}
              sx={{
                p: 1,
                transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                backgroundColor: `${theme.palette.background.default}`,
              }}
            >
              {/* Render task messages */}
              {task.messages.map((message, index) => {
                const isLast = index === task.messages.length - 1;
                return renderMessage(message, index, isLast);
              })}

              {/* Development mode metadata panel */}
              <DevMetadataPanel
                agentName={task.agentName}
                tier={task.tier}
                namespace={task.namespace}
                prompt={task.prompt}
              />
            </Box>
          </Collapse>

          {/* Task-level metadata (elapsed time and credits used) - shown outside collapse */}
          {(totalElapsedTime !== null || totalCreditsUsed !== null) && (
            <Box
              sx={{
                px: { xs: 1.25, sm: 1.5 },
                pb: { xs: 1, sm: 1.25 },
                pt: 0.5,
              }}
            >
              <MessageMetadata
                elapsedTime={totalElapsedTime}
                creditsUsed={totalCreditsUsed}
              />
            </Box>
          )}
        </Box>
      </Box>
    );
  },
  (prevProps, nextProps) => {
    // Custom comparison function for React.memo
    // Only re-render if these props actually changed

    // If message count changed, we need to re-render
    if (prevProps.task.messages.length !== nextProps.task.messages.length) {
      return false;
    }

    // If any of these key props changed, re-render
    if (
      prevProps.task.id !== nextProps.task.id ||
      prevProps.isExpanded !== nextProps.isExpanded ||
      prevProps.isStreaming !== nextProps.isStreaming ||
      prevProps.task.completionStatus !== nextProps.task.completionStatus ||
      prevProps.task.isWaiting !== nextProps.task.isWaiting
    ) {
      return false;
    }

    // If the last message changed (during streaming), re-render
    const prevLastMsg =
      prevProps.task.messages[prevProps.task.messages.length - 1];
    const nextLastMsg =
      nextProps.task.messages[nextProps.task.messages.length - 1];
    if (
      prevLastMsg?.id !== nextLastMsg?.id ||
      prevLastMsg?.content !== nextLastMsg?.content
    ) {
      return false;
    }

    // Otherwise, skip re-render
    return true;
  }
);

AgentTaskBlock.displayName = "AgentTaskBlock";

export default AgentTaskBlock;
