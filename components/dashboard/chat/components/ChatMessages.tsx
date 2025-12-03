"use client";

import React, { useEffect, useRef, useMemo } from "react";
import Box from "@mui/material/Box";

import { ChatMessage } from "../types/chat.types";
import MessageGroup from "./messages/MessageGroup";
import LoadingMessage from "./messages/LoadingMessage";
import { groupMessages } from "@/lib/chat/messageProcessing";
import { useSmartScroll } from "@/hooks/useSmartScroll";
import { useIncrementalTasks } from "@/hooks/useIncrementalTasks";

interface ChatMessagesProps {
  messages: ChatMessage[];
  isAgentProcessing: boolean;
}

const ChatMessages: React.FC<ChatMessagesProps> = React.memo(
  ({ messages, isAgentProcessing }) => {
    const { containerRef, scrollToBottom } = useSmartScroll();
    const prevMessagesRef = useRef<ChatMessage[]>([]);
    const prevIsAgentProcessingRef = useRef<boolean>(false);

    // Group messages by role and time proximity
    const messageGroups = useMemo(() => {
      return groupMessages(messages);
    }, [messages]);

    // Compute tasks once for all messages (O(k) where k = new messages)
    // This is more efficient than each MessageGroup computing tasks independently
    // Tasks will only be created for agent-related messages (USER messages are skipped)
    const allTasks = useIncrementalTasks(messages);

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
          flexGrow: 1,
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

          // Calculate the absolute starting index of this group in the full messages array
          // by finding the first message of this group in the messages array
          const firstMessageId = group.messages[0]?.id;
          const groupStartIndex = messages.findIndex(
            (msg) => msg.id === firstMessageId
          );

          return (
            <MessageGroup
              key={group.id}
              messages={group.messages}
              role={group.role}
              showTimestamp={true}
              isStreaming={group.isStreaming}
              showAvatar={shouldShowAvatar}
              allMessages={messages}
              groupStartIndex={groupStartIndex >= 0 ? groupStartIndex : 0}
              tasks={allTasks}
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
