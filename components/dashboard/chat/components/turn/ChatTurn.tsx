"use client";

import React, { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import Typography from "@mui/material/Typography";
import { keyframes, useTheme } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { TodoItem } from "@/hooks/useTodoState";
import type { StreamingAgentState } from "@/store/chatStore";
import MarkdownRenderer from "@/lib/markdown/MarkdownRenderer";
import UserMessage from "../messages/UserMessage";
import ErrorMessage from "../messages/ErrorMessage";
import SummaryMessage from "../messages/SummaryMessage";
import CurriRow from "./CurriRow";
import PlanBlock from "./PlanBlock";
import ResultCards from "./ResultCards";
import SentContext from "./SentContext";
import WorkLine from "./WorkLine";
import { Appear, ItemList, TurnContext, focusRing, ordinalsOf } from "./parts";
import { countSteps, type Turn, type TurnEvent } from "./turnModel";

export interface ChatTurnProps {
  turn: Turn;
  /** The session's plan, when this turn shows it. */
  plan: TodoItem[] | null;
  /** What went wrong with the stream (the last turn only): shown after Curri's rows. */
  notice?: string;
  streamState: StreamingAgentState;
  /** Whether a row fades in: only rows that arrive while the chat is open do. The key is the row's place in the turn. */
  animateRow: (key: string) => boolean;
}

/** While Curri works, the fold shows only this many of the latest items. */
const VISIBLE_WHILE_RUNNING = 4;

const blink = keyframes`50% { opacity: 0; }`;

/** Curri's text at full size; text still streaming ends with a caret. */
function AnswerText({ text, live, title }: { text: string; live: boolean; title?: string }) {
  const theme = useTheme();
  return (
    <Box
      title={title}
      sx={{
        color: "text.primary",
        "& .answer > :first-of-type": { mt: 0 },
        "& .answer > :last-child": { mb: 0 },
        ...(live && {
          "& .answer > :last-child::after": {
            content: '""',
            display: "inline-block",
            width: 7,
            height: "1em",
            ml: 0.5,
            verticalAlign: "text-bottom",
            bgcolor: "primary.main",
            animation: `${blink} 1s steps(1) infinite`,
            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
          },
        }),
      }}
    >
      <MarkdownRenderer content={text} className="answer" style={{ fontSize: theme.typography.body2.fontSize }} />
    </Box>
  );
}

/** A thin line between turns: "Earlier messages summarized", "Switched to Haiku 5.5". */
function Divider({ text }: { text: string }) {
  return (
    <Box role="separator" aria-label={text} sx={{ display: "flex", alignItems: "center", gap: 1.5, flexShrink: 0 }}>
      <Box sx={{ flex: 1, borderTop: 1, borderColor: "divider" }} />
      <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 400 }}>
        {text}
      </Typography>
      <Box sx={{ flex: 1, borderTop: 1, borderColor: "divider" }} />
    </Box>
  );
}

/**
 * Curri's work on a turn: the work line, which opens the fold (the plan and
 * the items) while the turn runs and closes it when the turn ends, then the
 * result cards and the answer.
 */
function Work({ turn, plan }: { turn: Turn; plan: TodoItem[] | null }) {
  const running = turn.status === "running";
  // null = the user has not touched the fold: it follows the run.
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const wasRunning = useRef(running);
  const listRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);

  // A turn that runs again starts the fold fresh.
  useEffect(() => {
    if (running && !wasRunning.current) {
      setUserOpen(null);
      setShowEarlier(false);
    }
    wasRunning.current = running;
  }, [running]);

  const hasFold = turn.items.length > 0 || !!plan;
  const hasLine = running || hasFold;
  const open = hasFold && (userOpen ?? running);
  const clipped = running && !showEarlier && turn.items.length > VISIBLE_WHILE_RUNNING;
  const items = clipped ? turn.items.slice(-VISIBLE_WHILE_RUNNING) : turn.items;
  const hidden = turn.items.slice(0, turn.items.length - items.length);
  const earlier = countSteps(hidden);
  const foldId = `fold-${turn.id}`;
  const text = turn.answer ?? turn.liveText;
  const answerTime = turn.answerAt && !Number.isNaN(new Date(turn.answerAt).getTime()) ? format(new Date(turn.answerAt), "p") : undefined;

  // Opening an item or moving into the fold is the reader's: the fold stays open, with every item in view.
  const keep = () => {
    setUserOpen(true);
    setShowEarlier(true);
  };

  // After "earlier steps", focus goes to the first item it revealed instead of dropping to the page.
  useEffect(() => {
    if (!focusFirst.current || clipped) return;
    focusFirst.current = false;
    const first = listRef.current?.firstElementChild;
    if (first instanceof HTMLElement) {
      first.tabIndex = -1;
      first.focus();
    }
  });

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1.25, minWidth: 0 }}>
      {hasLine && (
        <Box>
          {running && (
            <Box role="status" aria-live="polite" sx={visuallyHidden}>
              {turn.activity}
            </Box>
          )}
          {hasFold ? (
            <ButtonBase
              aria-expanded={open}
              aria-controls={open ? foldId : undefined}
              onClick={() => setUserOpen(!open)}
              sx={(theme) => ({
                display: "flex",
                alignItems: "center",
                gap: 0.75,
                maxWidth: "100%",
                minHeight: 22,
                borderRadius: `${theme.tokens.radius.sm}px`,
                textAlign: "left",
                "&:hover .fold-chevron": { color: "text.primary" },
                ...focusRing(theme),
              })}
            >
              <WorkLine turn={turn} />
              <ExpandMoreIcon
                className="fold-chevron"
                aria-hidden="true"
                sx={(theme) => ({
                  flex: "none",
                  width: 16,
                  height: 16,
                  color: "text.secondary",
                  transform: open ? "rotate(180deg)" : "none",
                  transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                })}
              />
            </ButtonBase>
          ) : (
            <Box sx={{ minHeight: 22, display: "flex", alignItems: "center" }}>
              <WorkLine turn={turn} />
            </Box>
          )}
          <Collapse in={open} unmountOnExit>
            <Box id={foldId} onClickCapture={keep} onFocusCapture={keep} sx={{ mt: 1, ml: 0.5, pl: 1.5, borderLeft: 1, borderColor: "divider", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1, minWidth: 0 }}>
              {plan && <PlanBlock todos={plan} running={running} />}
              {earlier > 0 && (
                <ButtonBase
                  onClick={() => {
                    focusFirst.current = true;
                    setShowEarlier(true);
                  }}
                  sx={(theme) => ({ justifySelf: "start", gap: 0.5, borderRadius: `${theme.tokens.radius.sm}px`, color: "text.secondary", "&:hover": { color: "text.primary" }, ...focusRing(theme) })}
                >
                  <Typography variant="caption" sx={{ fontWeight: 400, color: "inherit" }}>
                    {earlier > 0 ? `${earlier} earlier ${earlier === 1 ? "step" : "steps"}` : "Earlier activity"}
                  </Typography>
                  <ExpandMoreIcon aria-hidden="true" sx={{ width: 16, height: 16 }} />
                </ButtonBase>
              )}
              <ItemList items={items} listRef={listRef} />
            </Box>
          </Collapse>
        </Box>
      )}
      <ResultCards results={turn.results} />
      {text && (
        <Appear id="answer">
          <AnswerText text={text} live={turn.answer === null} title={answerTime} />
        </Appear>
      )}
    </Box>
  );
}

function EventRow({ event }: { event: Exclude<TurnEvent, { kind: "divider" }> }) {
  switch (event.kind) {
    case "summary":
      return <SummaryMessage message={event.message} state={event.state} showTimestamp={false} />;
    case "error":
      return <ErrorMessage message={event.message} />;
    case "stopped":
      return (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {event.text}
        </Typography>
      );
  }
}

/**
 * A turn: the user's bubble, then Curri's reply (the mark on its first row):
 * the work line with its fold, the result cards and the answer, with the
 * turn's divider lines, summaries, errors and Stopped note around them.
 */
export default function ChatTurn({ turn, plan, notice, streamState, animateRow }: ChatTurnProps) {
  const running = turn.status === "running";
  const context = { animate: (key: string) => running && animateRow(key), ordinals: ordinalsOf(turn.items) };

  const rows: Array<{ key: string; divider?: string; content?: React.ReactNode }> = [];
  const pushEvent = (event: TurnEvent) =>
    rows.push(event.kind === "divider" ? { key: event.key, divider: event.text } : { key: event.key, content: <EventRow event={event} /> });

  if (!turn.user && turn.sentContext.length > 0) rows.push({ key: "context", content: <SentContext items={turn.sentContext} /> });
  turn.events.filter((event) => event.before).forEach(pushEvent);
  const hasWork = running || turn.items.length > 0 || !!plan || turn.results.length > 0 || !!(turn.answer ?? turn.liveText);
  if (hasWork) rows.push({ key: "work", content: <Work turn={turn} plan={plan} /> });
  turn.events.filter((event) => !event.before).forEach(pushEvent);
  if (notice) {
    // A dropped connection waits for the network or retries; anything else failed.
    const failed = streamState === "error";
    rows.push({
      key: "notice",
      content: (
        <ErrorMessage
          message={{ id: "stream-notice", role: "ERROR", content: notice, timestamp: "", agent_type: null, metadata: null }}
          tone={failed ? "error" : "warning"}
          title={failed ? "Error" : "Connection lost"}
        />
      ),
    });
  }

  let first = true;
  return (
    <TurnContext.Provider value={context}>
      {turn.user && (
        <UserMessage
          message={turn.user}
          animate={animateRow("user")}
          context={turn.sentContext.length > 0 ? <SentContext items={turn.sentContext} /> : null}
        />
      )}
      {rows.map((row) => {
        if (row.divider) return <Divider key={row.key} text={row.divider} />;
        const avatar = first;
        first = false;
        return (
          <CurriRow key={row.key} avatar={avatar} animate={animateRow(row.key)}>
            {row.content}
          </CurriRow>
        );
      })}
    </TurnContext.Provider>
  );
}
