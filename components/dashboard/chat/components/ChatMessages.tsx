"use client";

import React, { useEffect, useRef, useMemo } from "react";
import Box from "@mui/material/Box";

import { ChatMessage } from "../types/chat.types";
import MessageGroup from "./messages/MessageGroup";
import LoadingMessage from "./messages/LoadingMessage";
import { groupMessages } from "@/lib/chat/messageProcessing";
import { useSmartScroll } from "@/hooks/useSmartScroll";

interface ChatMessagesProps {
  messages: ChatMessage[];
  isAgentProcessing: boolean;
}

const ChatMessages: React.FC<ChatMessagesProps> = React.memo(
  ({ messages, isAgentProcessing }) => {
    const { containerRef, scrollToBottom } = useSmartScroll();
    const prevMessagesRef = useRef<ChatMessage[]>([]);
    const prevIsAgentProcessingRef = useRef<boolean>(false);

    // Filter out specialist tool messages (both TOOL_CALL and TOOL_RESULT)
    const filteredMessages = useMemo(() => {
      // Specialist message tools to filter out
      const specialistMessageTools = [
        'store_extracted_facts',
        'send_tailored_profile_data',
        'submit_gathered_information',
        'send_job_analysis',
        'send_design_spec',
        'send_tailored_content',
      ];

      return messages.filter((msg) => {
        const isSpecialistTool =
          (msg.role === 'TOOL_CALL' || msg.role === 'TOOL_RESULT') &&
          msg.metadata?.tool_name &&
          specialistMessageTools.includes(msg.metadata.tool_name as string);
        return !isSpecialistTool;
      });
    }, [messages]);

    // Group filtered messages by role and time proximity
    const messageGroups = useMemo(() => {
      return groupMessages(filteredMessages);
    }, [filteredMessages]);

    // Handle scrolling when messages or processing state changes
    useEffect(() => {
      const prevMessages = prevMessagesRef.current;
      const prevIsAgentProcessing = prevIsAgentProcessingRef.current;

      // Check if we should scroll to bottom
      const shouldScrollToBottom =
        // New messages were added
        messages.length > prevMessages.length ||
        // Agent started or stopped processing
        isAgentProcessing !== prevIsAgentProcessing ||
        // First render with messages
        (messages.length > 0 && prevMessages.length === 0);

      if (shouldScrollToBottom) {
        // Use requestAnimationFrame to ensure DOM is updated before scrolling
        requestAnimationFrame(() => {
          scrollToBottom();
        });
      }

      // Update refs
      prevMessagesRef.current = messages;
      prevIsAgentProcessingRef.current = isAgentProcessing;
    }, [messages, isAgentProcessing, scrollToBottom]);

    return (
      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          p: 2,
          gap: 1, // No gap - spacing handled by MessageGroup
        }}
      >
        {messageGroups.map((group, index) => {
          // Determine if this agent group should show an avatar
          // Show avatar if this is an agent group that comes after a non-agent group
          const isAgentGroup = ["AGENT", "TOOL_CALL", "TOOL_RESULT"].includes(
            group.role
          );
          const shouldShowAvatar =
            isAgentGroup &&
            (index === 0 || // First group
              !["AGENT", "TOOL_CALL", "TOOL_RESULT"].includes(
                messageGroups[index - 1]?.role
              )); // Previous group was not agent-related

          return (
            <MessageGroup
              key={group.id}
              messages={group.messages}
              role={group.role}
              showTimestamp={true}
              isStreaming={group.isStreaming}
              showAvatar={shouldShowAvatar}
              allMessages={filteredMessages}
            />
          );
        })}

        {isAgentProcessing && (
          <LoadingMessage
            showAvatar={
              messageGroups.length === 0 || // First message
              !["AGENT", "TOOL_CALL", "TOOL_RESULT"].includes(
                messageGroups[messageGroups.length - 1]?.role
              ) // Last group was not agent-related
            }
          />
        )}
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

ChatMessages.displayName = "ChatMessages";
