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

const ChatMessages: React.FC<ChatMessagesProps> = React.memo(
  ({ messages, isAgentProcessing }) => {
    const theme = useTheme();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messageContainerRef = useRef<HTMLDivElement>(null);
    const lastMessageCountRef = useRef(0);

    useEffect(() => {
      // Only scroll if messages actually changed, not just re-rendered
      if (messages.length !== lastMessageCountRef.current) {
        lastMessageCountRef.current = messages.length;
        if (messageContainerRef.current) {
          messageContainerRef.current.scrollTop =
            messageContainerRef.current.scrollHeight;
        }
      }
    }, [messages.length]);

    const renderMessage = (msg: ChatMessage) => {
      // Check metadata to determine specific message type
      const messageType = msg.metadata?.type;

      // Handle tool calls and tool results based on metadata
      if (messageType === "tool_call" || messageType === "tool_result") {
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
                  content: `Unsupported message role: ${msg.role}. Content: ${
                    typeof msg.content === "string"
                      ? msg.content
                      : JSON.stringify(msg.content)
                  }`,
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
  },
  (prevProps, nextProps) => {
    // Custom comparison to prevent unnecessary re-renders
    if (prevProps.isAgentProcessing !== nextProps.isAgentProcessing) {
      return false;
    }

    if (prevProps.messages.length !== nextProps.messages.length) {
      return false;
    }

    // Check if message IDs or content changed
    for (let i = 0; i < prevProps.messages.length; i++) {
      const prevMsg = prevProps.messages[i];
      const nextMsg = nextProps.messages[i];

      if (prevMsg.id !== nextMsg.id || prevMsg.content !== nextMsg.content) {
        return false;
      }
    }

    return true; // Props are equal, skip re-render
  }
);

export default ChatMessages;

ChatMessages.displayName = 'ChatMessages';
