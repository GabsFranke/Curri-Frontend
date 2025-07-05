"use client";

import React, { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";

import { ChatMessage } from "../types/chat.types";
import UserMessage from "./messages/UserMessage";
import AgentMessage from "./messages/AgentMessage";
import SystemMessage from "./messages/SystemMessage";
import ErrorMessage from "./messages/ErrorMessage";
import LoadingMessage from "./messages/LoadingMessage";
import ToolMessage from "./messages/ToolMessage";

interface ChatMessagesProps {
  messages: ChatMessage[];
  isAgentProcessing: boolean;
}

const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  isAgentProcessing,
}) => {
  const theme = useTheme();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messageContainerRef.current) {
      messageContainerRef.current.scrollTop =
        messageContainerRef.current.scrollHeight;
    }
  }, [messages, isAgentProcessing]);

  const renderMessage = (msg: ChatMessage) => {
    // Check metadata to determine specific message type
    const messageType = msg.metadata?.type;
    
    // Handle tool calls and tool results based on metadata
    if (messageType === 'tool_call' || messageType === 'tool_result') {
      return (
        <ToolMessage
          key={msg.id || msg.timestamp}
          message={msg}
          showTimestamp={true}
          showAvatar={true}
        />
      );
    }
    
    // TODO: Add logic for showTimestamp and showAvatar based on message grouping later
    switch (msg.role) {
      case "USER":
        return (
          <UserMessage
            key={msg.id || msg.timestamp}
            message={msg}
            showTimestamp={true}
          />
        );
      case "AGENT":
        return (
          <AgentMessage
            key={msg.id || msg.timestamp}
            message={msg}
            showTimestamp={true}
            showAvatar={true}
          />
        );
      case "SYSTEM":
        return (
          <SystemMessage
            key={msg.id || msg.timestamp}
            message={msg}
            showTimestamp={false}
          />
        );
      case "ERROR":
        return (
          <ErrorMessage
            key={msg.id || msg.timestamp}
            message={msg}
            showTimestamp={true}
          />
        );
      case "TOOL_CALL":
        return (
          <ToolMessage
            key={msg.id || msg.timestamp}
            message={msg}
            showTimestamp={true}
            showAvatar={true}
          />
        );
      case "TOOL_RESULT":
        return (
          <ToolMessage
            key={msg.id || msg.timestamp}
            message={msg}
            showTimestamp={true}
            showAvatar={true}
          />
        );
      default:
        console.warn("Unknown message role in ChatMessages:", msg.role, msg);
        return (
          <Box
            key={msg.id || msg.timestamp}
            sx={{ my: 1, p: 1, bgcolor: "grey.300", borderRadius: 1 }}
          >
            <SystemMessage
              message={{
                ...msg,
                text: `Unsupported message role: ${msg.role}. Content: ${msg.text}`,
              }}
            />
          </Box>
        );
    }
  };

  return (
    <Box
      ref={messageContainerRef}
      sx={{
        flexGrow: 1,
        overflowY: "auto",
        p: 2,
        backgroundColor: theme.palette.background.default,
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
      }}
    >
      {messages.map((msg) => renderMessage(msg))}
      {isAgentProcessing && <LoadingMessage showAvatar={true} />}
      <div ref={messagesEndRef} />
    </Box>
  );
};

export default ChatMessages;
