"use client";

import React, { useEffect, useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import { ChatMessage } from "../types/chat.types";
import type { TodoItem } from "@/hooks/useTodoState";
import type { StreamingAgentState } from "@/store/chatStore";
import { useSmartScroll } from "@/hooks/useSmartScroll";
import { useToolStateManager } from "@/hooks/useToolStateManager";
import { usePrefersReducedMotion } from "@/components/landing/motion";
import ChatTurn from "./turn/ChatTurn";
import TypingRow from "./turn/TypingRow";
import { buildTurns, planAnchorIndex } from "./turn/turnModel";

const NO_TODOS: TodoItem[] = [];

interface ChatMessagesProps {
  messages: ChatMessage[];
  isAgentProcessing: boolean;
  /** The session's plan (its todos). */
  todos?: TodoItem[];
  streamState?: StreamingAgentState;
  /** What Curri is doing now, for the row under a running turn. */
  status?: string | null;
  isWaitingForUser?: boolean;
}

/**
 * The conversation as turns: each user message, then Curri's reply with its
 * plan card, tool steps and closing line. Scrolls to the newest message
 * while the reader is at the bottom.
 */
const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  isAgentProcessing,
  todos = NO_TODOS,
  streamState = "idle",
  status = null,
  isWaitingForUser = false,
}) => {
  const { containerRef, scrollToBottom } = useSmartScroll();
  const { getToolState, manager } = useToolStateManager();
  const animate = !usePrefersReducedMotion();

  const turns = useMemo(() => {
    // Register the calls first, so a call still waiting for its result reads as running.
    manager.processMessages(messages);
    return buildTurns(messages, getToolState);
  }, [messages, manager, getToolState]);

  const anchor = planAnchorIndex(turns, todos);
  // A run with no message in view yet (a chat started elsewhere): the typing row stands alone.
  const typingAlone = isAgentProcessing && turns.length === 0;

  // New messages, streamed text and plan changes keep the newest in view, while the reader is at the bottom.
  useEffect(() => {
    const frame = requestAnimationFrame(() => scrollToBottom());
    return () => cancelAnimationFrame(frame);
  }, [messages, isAgentProcessing, todos, scrollToBottom]);

  return (
    <Box
      ref={containerRef}
      data-testid="chat-messages"
      sx={{
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        p: 2,
      }}
    >
      {turns.length === 0 && !isAgentProcessing && (
        <Typography variant="body2" sx={{ m: "auto", maxWidth: "18rem", textAlign: "center", color: "text.secondary" }}>
          Ask about a job, a CV or your applications.
        </Typography>
      )}
      {turns.map((turn, index) => (
        <ChatTurn
          key={turn.id}
          turn={turn}
          plan={index === anchor ? todos : null}
          isRunning={isAgentProcessing && index === turns.length - 1}
          streamState={streamState}
          status={status}
          isWaitingForUser={isWaitingForUser}
          animate={animate}
        />
      ))}
      {typingAlone && <TypingRow avatar animate={animate} status={status} isWaitingForUser={isWaitingForUser} />}
    </Box>
  );
};

export default ChatMessages;
