"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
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
import { timeOfDay } from "../../clockText";
import UserMessage from "../messages/UserMessage";
import ErrorMessage from "../messages/ErrorMessage";
import SummaryMessage from "../messages/SummaryMessage";
import CurriRow from "./CurriRow";
import PlanBlock from "./PlanBlock";
import ResultCards from "./ResultCards";
import SentContext from "./SentContext";
import WorkLine from "./WorkLine";
import { ItemList, TurnContext, focusRing, ordinalsOf } from "./parts";
import { countSteps, turnItems, type MessageBlock, type Stretch, type Turn, type TurnEvent } from "./turnModel";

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
function AnswerText({ text, live, title, id }: { text: string; live: boolean; title?: string; id: string }) {
  const theme = useTheme();
  return (
    <Box
      data-testid="message-block"
      data-message-key={id}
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
 * One stretch of Curri's work: its work line, which opens the Fold (the plan
 * and the items) while the turn runs and closes it when the turn ends. While
 * the turn runs the Fold shows its newest items; the window only moves forward,
 * since the stretch's items only grow.
 */
function Fold({ stretch, plan, running, activity }: { stretch: Stretch; plan: TodoItem[] | null; running: boolean; activity: string }) {
  const t = useTranslations("chat");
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

  const hasFold = stretch.items.length > 0 || !!plan;
  const open = hasFold && (userOpen ?? running);
  const clipped = running && !showEarlier && stretch.items.length > VISIBLE_WHILE_RUNNING;
  const start = clipped ? stretch.items.length - VISIBLE_WHILE_RUNNING : 0;
  const items = stretch.items.slice(start);
  const earlier = countSteps(stretch.items.slice(0, start));
  const foldId = `fold-${useId()}`;
  const line = <WorkLine running={stretch.running} activity={activity} startedAt={stretch.startedAt} seconds={stretch.seconds} steps={stretch.steps} cost={stretch.cost} />;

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
    <Box data-testid="fold" data-key={stretch.key} data-open={open ? "true" : "false"} data-window-start={start} data-items={stretch.items.length}>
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
          {line}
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
        <Box sx={{ minHeight: 22, display: "flex", alignItems: "center" }}>{line}</Box>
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
                {t("turn.earlierSteps", { count: earlier })}
              </Typography>
              <ExpandMoreIcon aria-hidden="true" sx={{ width: 16, height: 16 }} />
            </ButtonBase>
          )}
          <ItemList items={items} listRef={listRef} />
        </Box>
      </Collapse>
    </Box>
  );
}

/** One of Curri's messages, in place: it streams where it stays. */
function MessageView({ block }: { block: MessageBlock }) {
  const locale = useLocale();
  const time = new Date(block.at);
  return <AnswerText id={block.key} text={block.text} live={block.live} title={Number.isNaN(time.getTime()) ? undefined : timeOfDay(time, locale)} />;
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
 * A turn: the user's bubble, then Curri's reply in arrival order (the mark on
 * its first row): a Fold for each stretch of work and Curri's messages between
 * them, streaming in place, then the result cards, with the turn's divider
 * lines, summaries, errors and Stopped note around them.
 */
function ChatTurn({ turn, plan, notice, streamState, animateRow }: ChatTurnProps) {
  const t = useTranslations("chat");
  const running = turn.status === "running";
  const context = { animate: (key: string) => running && animateRow(key), ordinals: ordinalsOf(turnItems(turn)) };

  const rows: Array<{ key: string; divider?: string; content?: React.ReactNode }> = [];
  const pushEvent = (event: TurnEvent) =>
    rows.push(event.kind === "divider" ? { key: event.key, divider: event.text } : { key: event.key, content: <EventRow event={event} /> });

  if (!turn.user && turn.sentContext.length > 0) rows.push({ key: "context", content: <SentContext items={turn.sentContext} /> });
  turn.events.filter((event) => event.before).forEach(pushEvent);

  // A plan with no write in view has no stretch to sit in: it gets a Fold of its own.
  const planOnly: Stretch = { type: "stretch", key: "plan", items: [], steps: 0, seconds: null, cost: null, startedAt: turn.startedAt, writesPlan: false, running };
  const blocks = plan && turn.planKey === null ? [...turn.blocks, planOnly] : turn.blocks;
  let foldShown = false;
  for (const block of blocks) {
    if (block.type === "message") {
      rows.push({ key: block.key, content: <MessageView block={block} /> });
      continue;
    }
    const stretchPlan = plan && (block.key === turn.planKey || block === planOnly) ? plan : null;
    if (block.items.length === 0 && !stretchPlan) continue;
    foldShown = block.running;
    rows.push({ key: block.key, content: <Fold stretch={block} plan={stretchPlan} running={running} activity={turn.activity} /> });
  }

  // Curri works and nothing shows it yet (or the last message is done): the status line stands alone.
  const last = blocks[blocks.length - 1];
  if (running && !foldShown && !(last?.type === "message" && last.live)) {
    rows.push({ key: "waiting", content: <WorkLine running activity={turn.activity} startedAt={turn.startedAt} seconds={turn.seconds} steps={0} cost={null} /> });
  }
  if (!running && turn.results.length > 0) rows.push({ key: "results", content: <ResultCards results={turn.results} /> });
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
          title={failed ? t("errorMessage.title") : streamState === "interrupted" ? t("errorMessage.serverRestarted") : t("errorMessage.connectionLost")}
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
      {running && (
        <Box role="status" aria-live="polite" sx={visuallyHidden}>
          {turn.activity}
        </Box>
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

// A settled turn keeps the same props while others stream, so it does not render again.
export default React.memo(ChatTurn);
