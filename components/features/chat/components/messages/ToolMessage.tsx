"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import { useTheme, Theme, SxProps } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";
import BuildIcon from "@mui/icons-material/Build";

import { alpha } from "@mui/material/styles";

const renderStructuredMetadata = (
  data: unknown,
  theme: Theme
): React.ReactNode => {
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
    <Box
      component="pre"
      sx={{
        mt: 0.5,
        p: 1,
        backgroundColor: alpha(theme.palette.text.primary, 0.05),
        borderRadius: "4px",
        fontSize: "0.75rem",
        overflowX: "auto",
        maxHeight: "150px",
        color: theme.palette.text.secondary,
        whiteSpace: "pre-wrap",
        wordBreak: "break-all",
      }}
    >
      {textOutput}
    </Box>
  );
};

const ToolMessage: React.FC<MessageComponentProps> = ({
  message,
  showTimestamp = true,
  showAvatar = true,
}) => {
  const theme = useTheme();
  const { type, text, metadata } = message;
  const toolName = metadata?.tool_name || "Unnamed Tool";

  let titleText = text;
  let contentDetail = null;
  let paperSx: SxProps<Theme> = {
    p: 1.5,
    borderRadius: "4px 16px 16px 16px",
    maxWidth: "80%",
    wordBreak: "break-word",
    position: "relative",
  };

  if (type === "TOOL_CALL") {
    titleText = `Calling: ${toolName}`;
    if (metadata?.tool_input) {
      contentDetail = renderStructuredMetadata(metadata.tool_input, theme);
    } else if (text && text !== titleText) {
      contentDetail = (
        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", mt: 0.5 }}>
          {text}
        </Typography>
      );
    }
    paperSx = {
      ...paperSx,
      backgroundColor:
        theme.palette.mode === "light"
          ? alpha(theme.palette.info.light, 0.2)
          : alpha(theme.palette.info.dark, 0.4),
      border: `1px dashed ${theme.palette.info.main}`,
      color: theme.palette.text.primary,
    };
  } else if (type === "TOOL_RESULT") {
    const isErrorResult = metadata?.status === "error";
    titleText = `Result from ${toolName}${isErrorResult ? " (Error)" : ""}:`;

    if (metadata?.tool_output !== undefined) {
      contentDetail = renderStructuredMetadata(metadata.tool_output, theme);
    } else if (text) {
      contentDetail = (
        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", mt: 0.5 }}>
          {text}
        </Typography>
      );
    }

    paperSx = {
      ...paperSx,
      backgroundColor:
        theme.palette.mode === "light"
          ? isErrorResult
            ? alpha(theme.palette.error.light, 0.2)
            : alpha(theme.palette.success.light, 0.2)
          : isErrorResult
          ? alpha(theme.palette.error.dark, 0.4)
          : alpha(theme.palette.success.dark, 0.4),
      border: `1px solid ${
        isErrorResult ? theme.palette.error.main : theme.palette.success.main
      }`,
      color: theme.palette.text.primary,
    };
  } else {
    // Fallback for unexpected type, though ChatMessages should prevent this
    titleText = text || "Tool Message";
    if (metadata) {
      contentDetail = renderStructuredMetadata(metadata, theme);
    }
    paperSx = {
      ...paperSx,
      backgroundColor: theme.palette.background.paper,
      border: `1px solid ${theme.palette.divider}`,
      color: theme.palette.text.primary,
    };
  }

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "flex-start",
        mb: 1,
        alignItems: "flex-start",
      }}
    >
      {showAvatar && (
        <Avatar
          sx={{
            bgcolor: theme.palette.info.main,
            color: theme.palette.info.contrastText,
            width: 32,
            height: 32,
            mr: 1.5,
            mt: 0.5,
          }}
        >
          <BuildIcon sx={{ fontSize: "1.25rem" }} />
        </Avatar>
      )}
      <Paper elevation={1} sx={paperSx}>
        <Typography
          variant="body2"
          sx={{ whiteSpace: "pre-wrap", fontWeight: "medium" }}
        >
          {titleText}
        </Typography>

        {contentDetail}

        {showTimestamp && message.timestamp && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              textAlign: "right",
              fontSize: "0.7rem",
              color: theme.palette.text.secondary,
              opacity: 0.8,
              mt: 0.5,
            }}
          >
            {format(new Date(message.timestamp), "p")}
          </Typography>
        )}
      </Paper>
    </Box>
  );
};

export default ToolMessage;
