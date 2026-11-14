"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import { ChatMessage } from "../types/chat.types";
import type { TodoItem } from "@/hooks/useTodoState";
import type { StreamingAgentState } from "@/store/chatStore";
import { useSmartScroll } from "@/hooks/useSmartScroll";
import { usePrefersReducedMotion } from "@/components/landing/motion";
import ChatTurn from "./turn/ChatTurn";
import ErrorMessage from "./messages/ErrorMessage";
import CurriRow, { Spinner } from "./turn/CurriRow";
import { buildTurns, planAnchorIndex, type TurnCache } from "./turn/turnModel";
import { EMPTY_TURN_STREAM, type TurnStream } from "@/lib/chat/turnStream";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";

const NO_TODOS: TodoItem[] = [];

interface ChatMessagesProps {
  messages: ChatMessage[];
  isAgentProcessing: boolean;
  /** The session's plan (its todos). */
  todos?: TodoItem[];
  streamState?: StreamingAgentState;
  /** The stream's turn as elements: the last turn is laid out from them, running or just ended. */
  turnStream?: TurnStream;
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
 * The conversation as turns: each user message, then Curri's reply in arrival
 * order as a Fold per stretch of work and Curri's messages between them, then
 * the result cards. Scrolls to the newest message while the reader is at the bottom.
 */
const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  isAgentProcessing,
  todos = NO_TODOS,
  streamState = "idle",
  turnStream = EMPTY_TURN_STREAM,
  notice = "",
  stoppedTurns = NO_STOPPED,
  isVisible = true,
  ready = true,
}) => {
  const t = useTranslations("chat");
  const locale = useLocale();
  const { containerRef, scrollToBottom } = useSmartScroll();
  const motion = !usePrefersReducedMotion();

  // Settled turns are kept between frames: only the last turn is built again while Curri streams.
  const turnCacheRef = useRef<TurnCache>({ turns: [] });
  const turns = useMemo(() => {
    // The turns' labels follow the locale: a locale change builds them all again.
    if (turnCacheRef.current.locale !== locale) turnCacheRef.current = { turns: [], locale };
    return buildTurns(messages, { t, lastTurnRunning: isAgentProcessing, stoppedTurns, stream: turnStream.elements }, turnCacheRef.current);
  }, [messages, isAgentProcessing, stoppedTurns, turnStream.elements, t, locale]);

  const anchor = planAnchorIndex(turns, todos);

  // A new run's plan can arrive before its write_todo step: until that step
  // moves the plan to the running turn, the earlier turn keeps the plan it had.
  const shownTodosRef = useRef(todos);
  const holdPlan = isAgentProcessing && anchor !== -1 && anchor < turns.length - 1;
  if (!holdPlan) shownTodosRef.current = todos;
  const shownTodos = shownTodosRef.current;

  // Rows on screen when the chat opens, loads or comes back into view stay
  // still; a row that arrives after that fades in once. Keys are places in the
  // turn, so a refetch that gives the rows new ids does not replay them.
  const decisionsRef = useRef(new Map<string, boolean>());
  const baselineRef = useRef(true);
  const wasVisibleRef = useRef(isVisible);
  if ((isVisible && !wasVisibleRef.current) || !ready) baselineRef.current = true;
  wasVisibleRef.current = isVisible;
  useEffect(() => {
    if (ready && isVisible) baselineRef.current = false;
  });
  const animateRow = useCallback(
    (key: string): boolean => {
      if (!motion) return false;
      const decisions = decisionsRef.current;
      if (baselineRef.current) {
        decisions.set(key, false);
        return false;
      }
      let decision = decisions.get(key);
      if (decision === undefined) {
        decision = true;
        decisions.set(key, decision);
      }
      return decision;
    },
    [motion]
  );
  // One stable function per turn, so a turn's props do not change while others stream.
  const turnAnimators = useMemo(() => {
    const byIndex = new Map<number, (key: string) => boolean>();
    return (index: number) => {
      let animate = byIndex.get(index);
      if (!animate) {
        animate = (key: string) => animateRow(`${index}:${key}`);
        byIndex.set(index, animate);
      }
      return animate;
    };
  }, [animateRow]);
  // A run with no message in view yet (a chat started elsewhere): the typing row stands alone.
  const typingAlone = isAgentProcessing && turns.length === 0;

  // New messages, streamed text and plan changes keep the newest in view, while the reader is at the bottom.
  useEffect(() => {
    const frame = requestAnimationFrame(() => scrollToBottom());
    return () => cancelAnimationFrame(frame);
  }, [messages, isAgentProcessing, todos, turnStream.elements, scrollToBottom]);

  return (
    <Box
      ref={containerRef}
      data-testid="chat-messages"
      sx={[
        {
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 1.5,
          p: 2,
        },
        thinScrollbarSx,
      ]}
    >
      {turns.length === 0 && !isAgentProcessing && !notice && (
        <Typography variant="body2" sx={{ m: "auto", maxWidth: "18rem", textAlign: "center", color: "text.secondary" }}>
          {t("messages.empty")}
        </Typography>
      )}
      {turns.map((turn, index) => {
        const isLast = index === turns.length - 1;
        return (
          <ChatTurn
            // By place: a refetch gives the turn's messages new ids, not a new turn.
            key={`turn-${index}`}
            turn={turn}
            plan={index === anchor ? shownTodos : null}
            notice={isLast ? notice : undefined}
            streamState={streamState}
            animateRow={turnAnimators(index)}
          />
        );
      })}
      {typingAlone && (
        <CurriRow avatar animate={animateRow("typing")} data-testid="typing-row">
          <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 22 }}>
            <Spinner />
            <Typography variant="caption" sx={{ fontWeight: 500, color: "text.primary" }}>
              {turnStream.elements.at(-1)?.kind === "thinking" ? t("turn.activity.thinking") : t("turn.activity.working")}
            </Typography>
          </Box>
        </CurriRow>
      )}
      {turns.length === 0 && notice && (
        <ErrorMessage
          message={{ id: "stream-notice", role: "ERROR", content: notice, timestamp: "", agent_type: null, metadata: null }}
          tone={streamState === "error" ? "error" : "warning"}
          title={streamState === "error" ? t("errorMessage.title") : streamState === "interrupted" ? t("errorMessage.serverRestarted") : t("errorMessage.connectionLost")}
        />
      )}
    </Box>
  );
};

export default ChatMessages;
