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
import {
  STOPPED_NOTE_TYPE,
  STREAMING_MESSAGE_ID,
  isShownByPlan,
  planInsertIndex,
  planSteps,
  summarizeTurn,
  type Turn,
  type TurnPart,
} from "./turnModel";

export interface ChatTurnProps {
  turn: Turn;
  /** The session's plan, when this turn shows it. */
  plan: TodoItem[] | null;
  /** This is the last turn and Curri is still working on it. */
  isRunning: boolean;
  streamState: StreamingAgentState;
  status: string | null;
  isWaitingForUser: boolean;
  animate: boolean;
}

const timeOf = (timestamp?: string) => (timestamp ? format(new Date(timestamp), "p") : undefined);

const isEmptyText = (part: TurnPart) =>
  part.kind === "text" && typeof part.message.content === "string" && part.message.content.trim() === "";

/** One part of Curri's reply, as its row's content. */
function PartContent({ part, streamState }: { part: TurnPart; streamState: StreamingAgentState }) {
  switch (part.kind) {
    case "text":
      // A stream error or a dropped connection comes as the streaming text.
      if (part.message.id === STREAMING_MESSAGE_ID && (streamState === "error" || streamState === "disconnected")) {
        return (
          <ErrorMessage
            message={part.message}
            tone={streamState === "error" ? "error" : "warning"}
            title={streamState === "error" ? "Error" : "Connection lost"}
          />
        );
      }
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
export default function ChatTurn({ turn, plan, isRunning, streamState, status, isWaitingForUser, animate }: ChatTurnProps) {
  const rows: Array<{ key: string; content: React.ReactNode; time?: string }> = [];
  const insertAt = plan ? planInsertIndex(turn) : -1;

  turn.parts.forEach((part, index) => {
    if (index === insertAt) rows.push({ key: "plan", content: <PlanCard todos={plan!} /> });
    if (plan && isShownByPlan(part)) return;
    if (isEmptyText(part)) return;
    const time = part.kind === "context" ? undefined : timeOf(part.kind === "tool" ? part.toolCall.timestamp : part.message.timestamp);
    rows.push({ key: part.key, content: <PartContent part={part} streamState={streamState} />, time });
  });
  if (plan && insertAt >= turn.parts.length) rows.push({ key: "plan", content: <PlanCard todos={plan} /> });

  const summary = summarizeTurn(turn, plan ? planSteps(plan).length : null);
  const showMeta = !isRunning && rows.length > 0 && metaLineText(summary) !== "";

  return (
    <>
      {turn.user && (
        <UserMessage
          message={turn.user}
          animate={animate}
          context={turn.sentContext.length > 0 ? <SentContext items={turn.sentContext} /> : null}
        />
      )}
      {rows.map((row, index) => (
        <CurriRow key={row.key} avatar={index === 0} animate={animate} title={row.time}>
          {row.content}
        </CurriRow>
      ))}
      {isRunning && (
        <TypingRow avatar={rows.length === 0} animate={animate} status={status} isWaitingForUser={isWaitingForUser} />
      )}
      {showMeta && (
        // Close under the answer, as one block with it.
        <CurriRow avatar={false} animate={animate} data-testid="meta-row" sx={{ mt: -0.75 }}>
          <MetaLine summary={summary} contextGroups={turn.contextGroups} />
        </CurriRow>
      )}
    </>
  );
}
