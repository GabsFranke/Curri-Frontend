"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";
import MarkdownRenderer from "@/lib/markdown/MarkdownRenderer";
import MessageMetadata from "./MessageMetadata";

interface AgentMessageProps extends MessageComponentProps {
  isLastInGroup?: boolean;
  elapsedTime?: number | null;
  creditsUsed?: number | null;
}

const AgentMessage: React.FC<AgentMessageProps> = ({
  message,
  showTimestamp = true,
  elapsedTime,
  creditsUsed,
}) => {
  const theme = useTheme();

  const content =
    typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

  return (
    <Box>
      <MarkdownRenderer
        content={content}
        className="agent-message-content"
        style={{ fontSize: "0.85rem" }}
      />

      <MessageMetadata elapsedTime={elapsedTime} creditsUsed={creditsUsed} />

      {showTimestamp && message.timestamp && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            fontSize: "0.7rem",
            color: theme.palette.text.secondary,
            opacity: 0.6,
          }}
        >
          {format(new Date(message.timestamp), "p")}
        </Typography>
      )}
    </Box>
  );
};

export default AgentMessage;
