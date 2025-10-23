"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import CircularProgress from "@mui/material/CircularProgress";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { useTheme, alpha } from "@mui/material/styles";
import { format } from "date-fns";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";
import MarkdownRenderer from "@/lib/markdown/MarkdownRenderer";
import { MessageComponentProps } from "../../types/chat.types";

export interface SummaryMessageProps extends MessageComponentProps {
  state?: "loading" | "success" | "error";
}

const SummaryMessage: React.FC<SummaryMessageProps> = ({
  message,
  showTimestamp = true,
  state = "success",
}) => {
  const theme = useTheme();
  const [isExpanded, setIsExpanded] = useState(false);

  const handleToggle = () => {
    setIsExpanded(!isExpanded);
  };

  const content =
    typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

  // Extract a preview (first 100 characters)
  const preview =
    content.length > 100 ? `${content.slice(0, 100)}...` : content;

  const getStateIcon = () => {
    switch (state) {
      case "loading":
        return (
          <CircularProgress size={12} sx={{ color: theme.palette.info.main }} />
        );
      case "success":
        return (
          <AutoAwesomeIcon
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
        return <AutoAwesomeIcon sx={{ fontSize: "0.875rem" }} />;
    }
  };

  const getStateColor = () => {
    switch (state) {
      case "loading":
        return theme.palette.info.main;
      case "success":
        return theme.palette.primary.main;
      case "error":
        return theme.palette.error.main;
      default:
        return theme.palette.primary.main;
    }
  };

  const getChipLabel = () => {
    switch (state) {
      case "loading":
        return "Summarizing Conversation...";
      case "success":
        return "Conversation Summary";
      case "error":
        return "Failed to Summarize Conversation";
      default:
        return "Conversation Summary";
    }
  };

  // Only show expand button if we have content and not loading
  const shouldShowExpandButton = state !== "loading" && content;

  return (
    <Box
      sx={{
        width: "100%",
        mb: 1.5,
      }}
    >
      {/* Summary chip header */}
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

        {shouldShowExpandButton && (
          <IconButton
            size="small"
            onClick={handleToggle}
            sx={{
              color: theme.palette.text.secondary,
              p: 0.25,
              opacity: 0.6,
              "&:hover": {
                opacity: 1,
              },
            }}
            title={isExpanded ? "Collapse Summary" : "Expand Summary"}
          >
            {isExpanded ? (
              <UnfoldLessIcon fontSize="small" />
            ) : (
              <UnfoldMoreIcon fontSize="small" />
            )}
          </IconButton>
        )}
      </Box>

      {/* Collapsible summary content */}
      {state !== "loading" && (
        <Collapse in={isExpanded}>
          <Box
            sx={{
              mt: 1,
              p: 2,
              borderRadius: 1,
              backgroundColor: alpha(
                state === "error"
                  ? theme.palette.error.main
                  : theme.palette.primary.main,
                0.03
              ),
              border: `1px solid ${alpha(
                state === "error"
                  ? theme.palette.error.main
                  : theme.palette.primary.main,
                0.15
              )}`,
            }}
          >
            <MarkdownRenderer
              content={content}
              className="summary-message-content"
              style={{
                fontSize: "0.8125rem",
                color:
                  state === "error"
                    ? theme.palette.error.dark
                    : theme.palette.text.primary,
              }}
            />
          </Box>
        </Collapse>
      )}

      {/* Timestamp */}
      {showTimestamp && message.timestamp && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            fontSize: "0.7rem",
            color: theme.palette.text.secondary,
            opacity: 0.6,
            mt: 0.25,
            ml: isExpanded ? 0 : 1,
          }}
        >
          {format(new Date(message.timestamp), "p")}
        </Typography>
      )}
    </Box>
  );
};

export default SummaryMessage;
