"use client";

import React from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import MarkdownRenderer from "@/lib/markdown/MarkdownRenderer";

/** One paragraph block of Curri's reply, in markdown. Its cost and time go on the turn's closing line. */
const AgentMessage: React.FC<MessageComponentProps> = ({ message }) => {
  const theme = useTheme();

  const content =
    typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

  return (
    <Box sx={{ "& .agent-message-content > :first-of-type": { mt: 0 }, "& .agent-message-content > :last-child": { mb: 0 } }}>
      <MarkdownRenderer
        content={content}
        className="agent-message-content"
        style={{ fontSize: theme.typography.body2.fontSize }}
      />
    </Box>
  );
};

export default AgentMessage;
