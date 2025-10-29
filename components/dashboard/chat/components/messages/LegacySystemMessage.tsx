"use client";

import React from "react";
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
      icon={<InfoOutlinedIcon sx={{ fontSize: "0.875rem" }} />}
      label="System Message"
      timestamp={message.timestamp}
      showTimestamp={showTimestamp}
      state="info"
      defaultExpanded={true}
      collapsible={false}
    >
      <div style={{ fontSize: "0.8125rem" }}>{content}</div>
    </SystemMessage>
  );
};

export default LegacySystemMessage;
