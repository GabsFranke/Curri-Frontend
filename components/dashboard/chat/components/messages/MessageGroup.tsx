"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { ChatMessage } from "../../types/chat.types";
import UserMessage from "./UserMessage";
import AgentMessage from "./AgentMessage";
import ToolInteraction from "./ToolInteraction";
import LegacySystemMessage from "./LegacySystemMessage";
import SummaryMessage from "./SummaryMessage";
import ErrorMessage from "./ErrorMessage";
import ActiveContextMessage from "./ActiveContextMessage";
import { useToolStateManager } from "@/hooks/useToolStateManager";

export interface MessageGroupProps {
  messages: ChatMessage[];
  role: ChatMessage["role"];
  showTimestamp?: boolean;
  isStreaming?: boolean;
  showAvatar?: boolean;
  allMessages?: ChatMessage[]; // All messages for tool call/result linking
}

const MessageGroup: React.FC<MessageGroupProps> = ({
  messages,
  role: _role, // Used for type checking but not in implementation
  showTimestamp = true,
  isStreaming = false,
  showAvatar = false,
  allMessages = messages, // Default to group messages if not provided
}) => {
  const theme = useTheme();
  const { getToolState, manager } = useToolStateManager();

  // Process messages in order, handling tool interactions properly
  const processedMessages = React.useMemo(() => {
    // CRITICAL: Process all messages FIRST to register tool calls before we try to use them
    manager.processMessages(allMessages);

    const processed: Array<{
      type: "message" | "tool_interaction";
      data:
        | ChatMessage
        | {
            toolCall: ChatMessage;
            toolResult?: ChatMessage;
            state: "loading" | "success" | "error";
          };
      key: string;
    }> = [];

    // Track processed tool results to avoid duplicates
    const processedToolResults = new Set<string>();

    messages.forEach((message, index) => {
      const messageType = message.metadata?.type;

      // Filter out route_to tool calls and results - they're internal routing only
      if (message.metadata?.tool_name === "route_to") {
        return;
      }

      if (messageType === "tool_call" || message.role === "TOOL_CALL") {
        // This is a tool call - look for corresponding result
        const toolCallId = String(message.metadata?.tool_call_id || message.id);
        const toolState = getToolState(toolCallId);

        // Find corresponding tool result in ALL messages (not just this group)
        const toolResult = allMessages.find(
          (msg) =>
            (msg.metadata?.type === "tool_result" ||
              msg.role === "TOOL_RESULT") &&
            String(msg.metadata?.tool_call_id) === toolCallId
        );

        if (toolResult) {
          processedToolResults.add(toolResult.id);
        }

        let state: "loading" | "success" | "error" = "loading";

        if (toolResult) {
          // Get all possible error message locations
          const getContentToCheck = () => {
            const contents: string[] = [];

            // Check main content
            if (typeof toolResult.content === "string") {
              contents.push(toolResult.content);
            } else if (toolResult.content) {
              // Extract error or output fields from content object
              const contentObj = toolResult.content as Record<string, unknown>;
              if (contentObj.error) {
                contents.push(String(contentObj.error));
              }
              if (contentObj.output) {
                contents.push(String(contentObj.output));
              }
            }

            // Check tool_output in metadata
            if (toolResult.metadata?.tool_output) {
              if (typeof toolResult.metadata.tool_output === "string") {
                contents.push(toolResult.metadata.tool_output);
              } else {
                // Extract error or output from tool_output object
                const toolOutput = toolResult.metadata.tool_output as Record<
                  string,
                  unknown
                >;
                if (toolOutput.error) {
                  contents.push(String(toolOutput.error));
                }
                if (toolOutput.output) {
                  contents.push(String(toolOutput.output));
                }
              }
            }

            return contents.join(" ");
          };

          // Check for error indicators in all possible locations
          const contentToCheck = getContentToCheck();
          const errorPatterns = [
            "Error:",
            "Failed to",
            "Exception:",
            "error:",
            "failed to",
            "exception:",
          ];

          const hasError =
            errorPatterns.some((pattern) =>
              contentToCheck.toLowerCase().includes(pattern.toLowerCase())
            ) ||
            toolResult.metadata?.status === "error" ||
            (toolResult.metadata?.tool_output as Record<string, unknown>)
              ?.error;

          state = hasError ? "error" : "success";
        } else if (toolState) {
          state = toolState.state;
        }

        // Check if this tool call has context metadata and is the first in the group
        const hasContextEvent =
          message.metadata?.contextChangeEvent === true &&
          message.metadata?.context &&
          processed.length === 0; // Only show on first message in group

        // If this tool call has context, add it as a separate item before the tool interaction
        if (hasContextEvent) {
          processed.push({
            type: "message",
            data: {
              ...message,
              role: "SYSTEM", // Treat as system message for rendering
            },
            key: `context-${toolCallId}-${index}`,
          });
        }

        processed.push({
          type: "tool_interaction",
          data: {
            toolCall: message,
            toolResult,
            state,
          },
          key: `tool-${toolCallId}-${index}`,
        });
      } else if (
        messageType === "tool_result" ||
        message.role === "TOOL_RESULT"
      ) {
        // Skip tool results if they were already processed with their tool call
        if (processedToolResults.has(message.id)) {
          return;
        }
        // Also skip if this is a route_to result
        const toolCallId = String(message.metadata?.tool_call_id);
        const matchingCall = allMessages.find(
          (m) =>
            String(m.metadata?.tool_call_id || m.id) === toolCallId &&
            m.metadata?.tool_name === "route_to"
        );
        if (matchingCall) {
          return;
        }
      } else {
        // Regular message (AGENT, USER, SYSTEM, ERROR)
        processed.push({
          type: "message",
          data: message,
          key: message.id || `${message.role}-${index}`,
        });
      }
    });

    return processed;
  }, [messages, getToolState, allMessages, manager]);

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
            <Box key={message.id || index} sx={{ mb: 1.5 }}>
              <ActiveContextMessage
                context={message.metadata.context}
                previousContext={message.metadata.previousContext}
                timestamp={message.timestamp}
                showTimestamp={false}
              />
            </Box>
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
        {processedMessages.map((item, index) => {
          const isLast = index === processedMessages.length - 1;

          if (item.type === "tool_interaction") {
            const { toolCall, toolResult, state } = item.data as {
              toolCall: ChatMessage;
              toolResult?: ChatMessage;
              state: "loading" | "success" | "error";
            };

            return (
              <ToolInteraction
                key={item.key}
                toolCall={toolCall}
                toolResult={toolResult}
                state={state}
                showTimestamp={showTimestamp && isLast}
                showAvatar={false} // Avatar is handled at group level
                isLastInGroup={isLast}
                elapsedTime={
                  isLast
                    ? toolResult?.elapsed_time ?? toolCall.elapsed_time
                    : undefined
                }
                creditsUsed={
                  isLast
                    ? toolResult?.credits_used ?? toolCall.credits_used
                    : undefined
                }
              />
            );
          } else {
            return renderMessage(item.data as ChatMessage, index, isLast);
          }
        })}
      </Box>
    </Box>
  );
};

export default MessageGroup;
