"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { MessageComponentProps } from "../../types/chat.types";
import SystemMessage from "./SystemMessage";

/**
 * Legacy system message component for backward compatibility
 * Wraps the new SystemMessage base component with the old message-based interface
 */
const LegacySystemMessage: React.FC<MessageComponentProps> = ({
  message,
  showTimestamp = true,
}) => {
  const content =
    typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

  return (
    <SystemMessage
      icon={<InfoOutlinedIcon sx={(theme) => ({ fontSize: theme.typography.body2.fontSize })} />}
      label="System Message"
      timestamp={message.timestamp}
      showTimestamp={showTimestamp}
      state="info"
      defaultExpanded={true}
      collapsible={false}
    >
      <Typography variant="body2" component="div">
        {content}
      </Typography>
    </SystemMessage>
  );
};

export default LegacySystemMessage;
