"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import { format } from "date-fns";
import type { TodoItem } from "@/hooks/useTodoState";
import type { StreamingAgentState } from "@/store/chatStore";
import UserMessage from "../messages/UserMessage";
import AgentMessage from "../messages/AgentMessage";
import ErrorMessage from "../messages/ErrorMessage";
import LegacySystemMessage from "../messages/LegacySystemMessage";
import SummaryMessage from "../messages/SummaryMessage";
import CurriRow from "./CurriRow";
import MetaLine, { metaLineText } from "./MetaLine";
import PlanCard from "./PlanCard";
import SentContext from "./SentContext";
import ToolRow from "./ToolRow";
import TypingRow from "./TypingRow";
import { STOPPED_NOTE_TYPE, isShownByPlan, planInsertIndex, summarizeTurn, type Turn, type TurnPart } from "./turnModel";

export interface ChatTurnProps {
  turn: Turn;
  /** The session's plan, when this turn shows it. */
  plan: TodoItem[] | null;
  /** The plan steps the closing line counts for this turn (kept once the turn is over); null counts its tool steps. */
  planStepCount: number | null;
  /** What went wrong with the stream (the last turn only): shown after Curri's rows. */
  notice?: string;
  /** This is the last turn and Curri is still working on it. */
  isRunning: boolean;
  streamState: StreamingAgentState;
  status: string | null;
  isWaitingForUser: boolean;
  /** Whether a row fades in: only rows that arrive while the chat is open do. `position` is the row's place in the turn. */
  animateRow: (key: string, position: string) => boolean;
}

const timeOf = (timestamp?: string) => (timestamp ? format(new Date(timestamp), "p") : undefined);

const isEmptyText = (part: TurnPart) =>
  part.kind === "text" && typeof part.message.content === "string" && part.message.content.trim() === "";

/** One part of Curri's reply, as its row's content. */
function PartContent({ part }: { part: TurnPart }) {
  switch (part.kind) {
    case "text":
      return <AgentMessage message={part.message} />;
    case "tool":
      return <ToolRow toolCall={part.toolCall} toolResult={part.toolResult} state={part.state} />;
    case "error":
      return <ErrorMessage message={part.message} />;
    case "summary":
      return <SummaryMessage message={part.message} state={part.state} showTimestamp={false} />;
    case "context":
      return <SentContext items={part.items} />;
    case "note":
      if (part.message.metadata?.type === STOPPED_NOTE_TYPE) {
        return (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {String(part.message.content)}
          </Typography>
        );
      }
      return <LegacySystemMessage message={part.message} showTimestamp={false} />;
  }
}

/**
 * A turn: the user's bubble, then Curri's rows (the mark on the first, its
 * space after), the plan card after Curri's first paragraph, the tool steps,
 * the answer, and a closing line once the turn is done.
 */
export default function ChatTurn({ turn, plan, planStepCount, notice, isRunning, streamState, status, isWaitingForUser, animateRow }: ChatTurnProps) {
  const rows: Array<{ key: string; position: string; content: React.ReactNode; time?: string }> = [];
  const insertAt = plan ? planInsertIndex(turn) : -1;
  const planRow = () => ({ key: "plan", position: "plan", content: <PlanCard todos={plan!} isRunning={isRunning} /> });

  turn.parts.forEach((part, index) => {
    if (index === insertAt) rows.push(planRow());
    if (plan && isShownByPlan(part)) return;
    if (isEmptyText(part)) return;
    const time = part.kind === "context" ? undefined : timeOf(part.kind === "tool" ? part.toolCall.timestamp : part.message.timestamp);
    rows.push({ key: part.key, position: `part-${index}`, content: <PartContent part={part} />, time });
  });
  if (plan && insertAt >= turn.parts.length) rows.push(planRow());
  if (notice) {
    // A dropped connection waits for the network or retries; anything else failed.
    const failed = streamState === "error";
    rows.push({
      key: "notice",
      position: "notice",
      content: (
        <ErrorMessage
          message={{ id: "stream-notice", role: "ERROR", content: notice, timestamp: "", agent_type: null, metadata: null }}
          tone={failed ? "error" : "warning"}
          title={failed ? "Error" : "Connection lost"}
        />
      ),
    });
  }

  const summary = summarizeTurn(turn, planStepCount);
  // While Curri works, the line shows only what it has gathered so far; once done, the whole summary.
  const showMeta = isRunning ? summary.contextCount > 0 : rows.length > 0 && metaLineText(summary) !== "";
  const metaSummary = isRunning ? { steps: 0, creditsUsed: null, elapsedTime: null, contextCount: summary.contextCount } : summary;

  return (
    <>
      {turn.user && (
        <UserMessage
          message={turn.user}
          animate={animateRow("user", "user")}
          context={turn.sentContext.length > 0 ? <SentContext items={turn.sentContext} /> : null}
        />
      )}
      {rows.map((row, index) => (
        <CurriRow key={row.key} avatar={index === 0} animate={animateRow(row.key, row.position)} title={row.time}>
          {row.content}
        </CurriRow>
      ))}
      {isRunning && (
        <TypingRow avatar={rows.length === 0} animate={animateRow("typing", "typing")} status={status} isWaitingForUser={isWaitingForUser} />
      )}
      {showMeta && (
        // Close under the answer, as one block with it.
        <CurriRow avatar={false} animate={animateRow("meta", "meta")} data-testid="meta-row" sx={{ mt: -0.75 }}>
          <MetaLine summary={metaSummary} contextGroups={turn.contextGroups} />
        </CurriRow>
      )}
    </>
  );
}
