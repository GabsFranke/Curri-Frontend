"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import CircularProgress from "@mui/material/CircularProgress";
import { useTheme, alpha } from "@mui/material/styles";
import { format } from "date-fns";
import BuildIcon from "@mui/icons-material/Build";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import ChecklistIcon from "@mui/icons-material/Checklist";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import { ChatMessage } from "../../types/chat.types";
import { getToolLabel } from "./toolLabelUtils";
import MessageMetadata from "./MessageMetadata";

/**
 * ToolInteraction component displays tool call and result information with detailed technical data.
 * 
 * This component extracts the user_facing_msg from message metadata if available,
 * otherwise falls back to a humanized version of the tool name using getToolLabel.
 * 
 * The component provides collapsible sections for technical details (inputs, outputs, errors)
 * while showing a clean, user-friendly label in the main chip display.
 * 
 * Requirements: 1.1, 1.2, 1.3, 7.2, 7.5
 */

/**
 * Props for the ToolInteraction component
 */
export interface ToolInteractionProps {
  toolCall: ChatMessage;
  toolResult?: ChatMessage;
  state: "loading" | "success" | "error";
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  showTimestamp?: boolean;
  showAvatar?: boolean;
  isLastInGroup?: boolean;
  elapsedTime?: number | null;
  creditsUsed?: number | null;
}

const ToolInteraction: React.FC<ToolInteractionProps> = ({
  toolCall,
  toolResult,
  state,
  isCollapsed: externalIsCollapsed,
  onToggleCollapse,
  showTimestamp = true,
  elapsedTime,
  creditsUsed,
}) => {
  const theme = useTheme();
  const [internalIsCollapsed, setInternalIsCollapsed] = useState(true); // Default to collapsed for cleaner UI

  // Use external collapse state if provided, otherwise use internal state
  const isCollapsed =
    externalIsCollapsed !== undefined
      ? externalIsCollapsed
      : internalIsCollapsed;
  const handleToggleCollapse =
    onToggleCollapse || (() => setInternalIsCollapsed(!internalIsCollapsed));

  // Extract tool name from content or metadata
  const getToolName = () => {
    // Always prefer metadata tool_name if available
    if (toolCall.metadata?.tool_name) {
      return toolCall.metadata.tool_name as string;
    }

    if (typeof toolCall.content === "string") {
      // Check if content includes the tool name (e.g., "🔧 get_user_profile")
      const toolMatch = toolCall.content.match(/([a-z_]+)$/);
      if (toolMatch) {
        return toolMatch[1];
      }

      // Try to extract tool name from content like "Using tool: list_available_cv_templates" (fallback)
      const match = toolCall.content.match(/Using tool:\s*([a-zA-Z_]+)/);
      if (match) {
        return match[1];
      }

      // If no pattern matches, return a generic name
      return "unknown_tool";
    }
    return "Tool";
  };

  const getStateIcon = () => {
    // Special icon for write_todo tool
    if (toolName === "write_todo") {
      return (
        <ChecklistIcon
          sx={{ 
            fontSize: theme.typography.body2.fontSize,
            color: theme.palette.primary.main 
          }}
        />
      );
    }

    switch (state) {
      case "loading":
        return (
          <CircularProgress size={12} sx={{ color: theme.palette.info.main }} />
        );
      case "success":
        return (
          <CheckCircleIcon
            sx={{ fontSize: theme.typography.body2.fontSize, color: theme.palette.success.main }}
          />
        );
      case "error":
        return (
          <ErrorIcon
            sx={{ fontSize: theme.typography.body2.fontSize, color: theme.palette.error.main }}
          />
        );
      default:
        return <BuildIcon sx={{ fontSize: theme.typography.body2.fontSize }} />;
    }
  };

  const getStateColor = () => {
    // Special color for write_todo tool
    if (toolName === "write_todo") {
      return theme.palette.primary.main;
    }

    switch (state) {
      case "loading":
        return theme.palette.info.main;
      case "success":
        return theme.palette.success.main;
      case "error":
        return theme.palette.error.main;
      default:
        return theme.palette.info.main;
    }
  };

  const getChipLabel = () => {
    // Check for user_facing_msg in metadata first (Requirement 1.2, 7.2)
    let userFacingMsg = toolCall.metadata?.user_facing_msg as string | undefined;
    
    // If there's an error, also check the tool result for user_facing_msg
    if (state === "error" && toolResult?.metadata?.tool_output) {
      const toolOutput = toolResult.metadata.tool_output;
      if (typeof toolOutput === "object" && toolOutput !== null) {
        const resultUserMsg = (toolOutput as Record<string, unknown>).user_facing_msg;
        if (resultUserMsg && typeof resultUserMsg === "string") {
          userFacingMsg = resultUserMsg;
        }
      }
    }
    
    if (userFacingMsg && userFacingMsg.trim().length > 0) {
      // Use user_facing_msg if available
      return userFacingMsg;
    }
    
    // Special handling for write_todo tool based on merge flag
    const toolName = (toolCall.metadata?.tool_name as string) || getToolName();
    if (toolName === "write_todo") {
      const toolInput = toolCall.metadata?.tool_input as { merge?: boolean } | undefined;
      const isMerge = toolInput?.merge === true;
      
      if (state === "loading") {
        return isMerge ? "Updating todo..." : "Writing todo...";
      } else if (state === "success") {
        return isMerge ? "Updated todo" : "Wrote todo";
      } else if (state === "error") {
        return isMerge ? "Failed to update todo" : "Failed to write todo";
      } else {
        return isMerge ? "Update todo" : "Write todo";
      }
    }
    
    // Fallback to humanized tool name (Requirement 1.3)
    return getToolLabel(toolName, state);
  };

  const StructuredDataDisplay: React.FC<{ data: unknown; title: string }> = ({
    data,
    title,
  }) => {
    if (data === undefined || data === null) return null;

    let textOutput: string;
    if (typeof data === "object") {
      try {
        textOutput = JSON.stringify(data, null, 2);
      } catch {
        textOutput = String(data);
      }
    } else {
      textOutput = String(data);
    }

    return (
      <Box sx={{ mb: 1.5 }}>
        <Typography
          variant="caption"
          sx={{
            fontWeight: "medium",
            color: theme.palette.text.secondary,
            display: "block",
            mb: 0.5,
          }}
        >
          {title}
        </Typography>
        <Box
          component="pre"
          sx={{
            p: 1,
            backgroundColor: alpha(theme.palette.text.primary, 0.03),
            fontSize: theme.typography.caption.fontSize,
            overflowX: "auto",
            maxHeight: "150px",
            color: theme.palette.text.primary,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            fontFamily: "monospace",
            borderRadius: 0.5,
            border: `1px solid ${alpha(theme.palette.text.primary, 0.08)}`,
          }}
        >
          {textOutput}
        </Box>
      </Box>
    );
  };

  const toolCallContent =
    typeof toolCall.content === "string"
      ? toolCall.content
      : JSON.stringify(toolCall.content);

  // Extract tool name for special handling
  const toolName = toolCall.metadata?.tool_name as string | undefined;

  // Type guards for metadata
  // For write_todo, ignore tool_input/tool_output as details are shown in TodoPanel
  const hasToolInput =
    toolName !== "write_todo" &&
    toolCall.metadata &&
    "tool_input" in toolCall.metadata &&
    toolCall.metadata.tool_input != null;
  const hasToolOutput =
    toolName !== "write_todo" &&
    toolResult?.metadata &&
    "tool_output" in toolResult.metadata &&
    toolResult.metadata.tool_output != null;

  // Only show technical details if user explicitly wants to see them
  const hasStructuredData = hasToolInput || hasToolOutput;
  const shouldShowCollapseButton = hasStructuredData;

  return (
    <Box
      sx={{
        width: "100%",
        mb: 1,
      }}
    >
      {/* Clean tool status chip */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
        }}
      >
        <Chip
          icon={getStateIcon()}
          label={getChipLabel()}
          size="small"
          variant="outlined"
          sx={{
            justifyContent: "flex-start",
            fontSize: theme.typography.caption.fontSize,
            height: "24px",
            width: "100%",
            py: 1.5,
            overflow: "hidden",
            borderRadius: theme.spacing(0.5),
            borderColor: alpha(getStateColor(), 0.3),
            color: theme.palette.text.secondary,
            backgroundColor: alpha(getStateColor(), 0.05),
            "& .MuiChip-icon": {
              fontSize: theme.typography.body2.fontSize,
              ml: 0.5,
            },
          }}
        />

        {shouldShowCollapseButton && (
          <IconButton
            size="small"
            onClick={handleToggleCollapse}
            sx={{
              color: theme.palette.text.secondary,
              p: 0.25,
              opacity: 0.6,
              "&:hover": {
                opacity: 1,
              },
            }}
            title="Show Details"
          >
            <UnfoldMoreIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      {/* Collapsible technical details */}
      <Collapse in={!isCollapsed}>
        <Box
          sx={{
            mt: 1,
            p: 1.5,
            borderRadius: 1,
            backgroundColor: alpha(theme.palette.text.primary, 0.02),
            border: `1px solid ${alpha(theme.palette.text.primary, 0.08)}`,
          }}
        >
          {/* Tool call content */}
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: "medium",
                color: theme.palette.text.secondary,
                display: "block",
                mb: 0.5,
              }}
            >
              Tool Call
            </Typography>
            <Typography
              variant="body2"
              sx={{
                fontFamily: "monospace",
                fontSize: theme.typography.caption.fontSize,
                color: theme.palette.text.primary,
                backgroundColor: alpha(theme.palette.text.primary, 0.03),
                p: 1,
                borderRadius: 0.5,
                border: `1px solid ${alpha(theme.palette.text.primary, 0.08)}`,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {toolCallContent}
            </Typography>
          </Box>

          {/* Tool input */}
          {hasToolInput && (
            <StructuredDataDisplay
              data={toolCall.metadata!.tool_input}
              title="Input"
            />
          )}

          {/* Tool result */}
          {toolResult && (
            <Box sx={{ mt: 1.5 }}>
              {/* Show error message prominently if state is error */}
              {state === "error" && (
                <>
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: "medium",
                      color: theme.palette.text.secondary,
                      display: "block",
                      mb: 1,
                    }}
                  >
                    Error
                  </Typography>
                  <Box
                    sx={{
                      p: 1,
                      bgcolor: alpha(theme.palette.error.main, 0.1),
                      fontSize: theme.typography.caption.fontSize,
                      overflowX: "auto",
                      maxHeight: "150px",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      fontFamily: "monospace",
                      borderRadius: 0.5,
                      border: `1px solid ${alpha(
                        theme.palette.error.main,
                        0.2
                      )}`,
                    }}
                  >
                    <Typography
                      variant="body2"
                      sx={{
                        color: theme.palette.error.dark,
                        fontSize: theme.typography.caption.fontSize,
                        fontWeight: "medium",
                      }}
                    >
                      {(() => {
                        // Try to extract error from tool_output
                        const toolOutput = toolResult.metadata?.tool_output;
                        
                        if (typeof toolOutput === "string") {
                          return toolOutput;
                        }
                        
                        if (typeof toolOutput === "object" && toolOutput !== null) {
                          const errorField = (toolOutput as Record<string, unknown>).error;
                          if (errorField) {
                            return String(errorField);
                          }
                        }
                        
                        // Fallback to content
                        if (typeof toolResult.content === "string") {
                          return toolResult.content;
                        }
                        
                        return "An error occurred while executing this tool.";
                      })()}
                    </Typography>
                  </Box>
                </>
              )}

              {/* Only show StructuredDataDisplay for non-error states to avoid duplicate error messages */}
              {state !== "error" && hasToolOutput && (
                <StructuredDataDisplay
                  data={toolResult!.metadata!.tool_output}
                  title="Output"
                />
              )}
            </Box>
          )}
        </Box>
      </Collapse>

      {/* Metadata */}
      <MessageMetadata elapsedTime={elapsedTime} creditsUsed={creditsUsed} />

      {/* Timestamp */}
      {showTimestamp && toolCall.timestamp && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            color: theme.palette.text.secondary,
            opacity: 0.6,
            mt: 0.25,
          }}
        >
          {format(new Date(toolCall.timestamp), "p")}
        </Typography>
      )}
    </Box>
  );
};

export default ToolInteraction;
