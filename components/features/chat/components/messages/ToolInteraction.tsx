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

import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import { ChatMessage } from "../../types/chat.types";

export interface ToolInteractionProps {
  toolCall: ChatMessage;
  toolResult?: ChatMessage;
  state: "loading" | "success" | "error";
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  showTimestamp?: boolean;
  showAvatar?: boolean;
  isLastInGroup?: boolean;
}

const ToolInteraction: React.FC<ToolInteractionProps> = ({
  toolCall,
  toolResult,
  state,
  isCollapsed: externalIsCollapsed,
  onToggleCollapse,
  showTimestamp = true,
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
    if (typeof toolCall.content === "string") {
      // Try to extract tool name from content like "Using tool: list_available_cv_templates"
      const match = toolCall.content.match(/Using tool:\s*([a-zA-Z_]+)/);
      if (match) {
        const toolName = match[1];
        // Convert snake_case to readable format
        return toolName
          .replace(/_/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase())
          .replace(/Cv/g, "CV"); // Special case for CV
      }
      return toolCall.content;
    }
    return "Tool";
  };

  const getStateIcon = () => {
    switch (state) {
      case "loading":
        return (
          <CircularProgress size={12} sx={{ color: theme.palette.info.main }} />
        );
      case "success":
        return (
          <CheckCircleIcon
            sx={{ fontSize: "0.875rem", color: theme.palette.success.main }}
          />
        );
      case "error":
        return (
          <ErrorIcon
            sx={{ fontSize: "0.875rem", color: theme.palette.error.main }}
          />
        );
      default:
        return <BuildIcon sx={{ fontSize: "0.875rem" }} />;
    }
  };

  const getStateColor = () => {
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
    const toolName = getToolName();

    // Make the labels more user-friendly
    const friendlyToolName = toolName
      .replace(/^Using tool:\s*/i, "")
      .replace(/List Available Cv Templates/i, "Fetching CV Templates")
      .replace(/Create Cv Metadata/i, "Creating CV")
      .replace(/Get User Profile/i, "Loading Profile")
      .replace(/Add Education Item/i, "Adding Education")
      .replace(/Add Experience Item/i, "Adding Experience")
      .replace(/Update.*Item/i, "Updating Profile");

    switch (state) {
      case "loading":
        return friendlyToolName.includes("ing")
          ? friendlyToolName
          : `${friendlyToolName}...`;
      case "success":
        return `${friendlyToolName
          .replace(/ing$/, "ed")
          .replace(/\.\.\.$/, "")}`;
      case "error":
        return `${friendlyToolName.replace(/\.\.\.$/, "")} failed`;
      default:
        return friendlyToolName;
    }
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
            fontSize: "0.7rem",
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
            fontSize: "0.75rem",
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

  // Type guards for metadata
  const hasToolInput =
    toolCall.metadata &&
    "tool_input" in toolCall.metadata &&
    toolCall.metadata.tool_input != null;
  const hasToolOutput =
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
            fontSize: "0.7rem",
            height: "24px",
            width: "100%",
            py: 1.5,
            borderRadius: theme.spacing(0.5),
            borderColor: alpha(getStateColor(), 0.3),
            color: theme.palette.text.secondary,
            backgroundColor: alpha(getStateColor(), 0.05),
            "& .MuiChip-icon": {
              fontSize: "0.875rem",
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
                fontSize: "0.7rem",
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
                fontSize: "0.75rem",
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
              {hasToolOutput && (
                <StructuredDataDisplay
                  data={toolResult!.metadata!.tool_output}
                  title="Output"
                />
              )}
            </Box>
          )}
        </Box>
      </Collapse>

      {/* Timestamp */}
      {showTimestamp && toolCall.timestamp && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            fontSize: "0.7rem",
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
