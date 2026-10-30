"use client";

import React, { useEffect, useMemo, useRef } from "react";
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
import ErrorMessage from "./messages/ErrorMessage";
import { buildTurns, planAnchorIndex, planSteps } from "./turn/turnModel";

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
  /** What went wrong with the stream, shown at the end of the last turn. */
  notice?: string;
  /** The turns the user stopped (by their user message's number), each closing with the Stopped note. */
  stoppedTurns?: number[];
  /** The chat is on screen; rows already there when it comes into view stay still. */
  isVisible?: boolean;
  /** The chat's messages are loaded; rows that come with them stay still. */
  ready?: boolean;
}

const NO_STOPPED: number[] = [];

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
  notice = "",
  stoppedTurns = NO_STOPPED,
  isVisible = true,
  ready = true,
}) => {
  const { containerRef, scrollToBottom } = useSmartScroll();
  const { getToolState, manager } = useToolStateManager();
  const motion = !usePrefersReducedMotion();

  const turns = useMemo(() => {
    // Register the calls first, so a call still waiting for its result reads as running.
    manager.processMessages(messages);
    return buildTurns(messages, getToolState, { lastTurnRunning: isAgentProcessing, stoppedTurns });
  }, [messages, manager, getToolState, isAgentProcessing, stoppedTurns]);

  const anchor = planAnchorIndex(turns, todos);

  // A new run's plan can arrive before its write_todo step: until that step
  // moves the plan to the running turn, the earlier turn keeps the plan it had.
  const shownTodosRef = useRef(todos);
  const holdPlan = isAgentProcessing && anchor !== -1 && anchor < turns.length - 1;
  if (!holdPlan) shownTodosRef.current = todos;
  const shownTodos = shownTodosRef.current;

  // Each turn's closing line keeps the plan step count it had when it finished,
  // even after a later turn takes the plan.
  const frozenStepsRef = useRef(new Map<number, number>());
  const planStepCountOf = (index: number, running: boolean): number | null => {
    const frozen = frozenStepsRef.current.get(index);
    if (frozen !== undefined) return frozen;
    if (index !== anchor) return null;
    const count = planSteps(shownTodos).length;
    if (!running) frozenStepsRef.current.set(index, count);
    return count;
  };

  // Rows on screen when the chat opens, loads or comes back into view stay
  // still; a row that arrives after that fades in once. A row that comes back
  // under a new id (a refetch) in a place already shown stays still too.
  const decisionsRef = useRef(new Map<string, boolean>());
  const seenRef = useRef(new Set<string>());
  const baselineRef = useRef(true);
  const wasVisibleRef = useRef(isVisible);
  if ((isVisible && !wasVisibleRef.current) || !ready) baselineRef.current = true;
  wasVisibleRef.current = isVisible;
  useEffect(() => {
    if (ready && isVisible) baselineRef.current = false;
  });
  const animateRow = (key: string, position: string): boolean => {
    if (!motion) return false;
    const decisions = decisionsRef.current;
    if (baselineRef.current) {
      decisions.set(key, false);
      seenRef.current.add(position);
      return false;
    }
    let decision = decisions.get(key);
    if (decision === undefined) {
      decision = !seenRef.current.has(position);
      decisions.set(key, decision);
      seenRef.current.add(position);
    }
    return decision;
  };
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
      {turns.length === 0 && !isAgentProcessing && !notice && (
        <Typography variant="body2" sx={{ m: "auto", maxWidth: "18rem", textAlign: "center", color: "text.secondary" }}>
          Ask about a job, a CV or your applications.
        </Typography>
      )}
      {turns.map((turn, index) => {
        const isLast = index === turns.length - 1;
        const running = isAgentProcessing && isLast;
        return (
          <ChatTurn
            // By place: a refetch gives the turn's messages new ids, not a new turn.
            key={`turn-${index}`}
            turn={turn}
            plan={index === anchor ? shownTodos : null}
            planStepCount={planStepCountOf(index, running)}
            notice={isLast ? notice : undefined}
            isRunning={running}
            streamState={streamState}
            status={status}
            isWaitingForUser={isWaitingForUser}
            animateRow={(key, position) => animateRow(`${index}:${key}`, `${index}:${position}`)}
          />
        );
      })}
      {typingAlone && <TypingRow avatar animate={animateRow("typing", "typing")} status={status} isWaitingForUser={isWaitingForUser} />}
      {turns.length === 0 && notice && (
        <ErrorMessage
          message={{ id: "stream-notice", role: "ERROR", content: notice, timestamp: "", agent_type: null, metadata: null }}
          tone={streamState === "error" ? "error" : "warning"}
          title={streamState === "error" ? "Error" : "Connection lost"}
        />
      )}
    </Box>
  );
};

export default ChatMessages;
