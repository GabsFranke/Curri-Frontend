import { ChatMessage } from "../../types/chat.types";
import { groupMessages } from "@/lib/chat/messageProcessing";
import { isSpecialistMessageTool } from "@/lib/chat/constants";
import { getLeafTasks } from "@/lib/chat/taskUtils";
import type { ToolState } from "@/lib/chat/toolStateManager";
import type { TodoItem } from "@/hooks/useTodoState";
import type { ContextGroup, ContextMetadata } from "@/types/context-gathering.types";
import { CONTEXT_TYPE_LABELS, type ChatContextItem } from "@/store/chatContextStore";

/**
 * A turn of the chat: the user's message, then everything Curri did for it
 * (text, tool steps, errors, notes), up to the next user message.
 */

/** `stopped`: the call never got a result and its run is over (stopped, or it failed). */
export type ToolRunState = "loading" | "success" | "error" | "stopped";

export type TurnPart =
  | { kind: "text"; key: string; message: ChatMessage }
  | { kind: "tool"; key: string; toolCall: ChatMessage; toolResult?: ChatMessage; state: ToolRunState }
  | { kind: "error"; key: string; message: ChatMessage }
  /** A conversation summary (agent_type "summarizer"). */
  | { kind: "summary"; key: string; message: ChatMessage; state: Exclude<ToolRunState, "stopped"> }
  /** Any other system message: a short note in Curri's column. */
  | { kind: "note"; key: string; message: ChatMessage }
  /** The context a turn without a user message started with (a summarized chat). */
  | { kind: "context"; key: string; items: ChatContextItem[] };

export interface Turn {
  id: string;
  user: ChatMessage | null;
  parts: TurnPart[];
  /** What the user's message carried, from the message itself or the turn's context event. */
  sentContext: ChatContextItem[];
  /** What Curri's specialists gathered during the turn. */
  contextGroups: ContextGroup[];
  /** The run's cost in cents: `credits_used` is the run's running total, so the turn's highest value. */
  creditsUsed: number | null;
  /** The run's duration in seconds, the same way. */
  elapsedTime: number | null;
  /** The turn wrote Curri's plan (a `write_todo` call that did not fail). */
  writesPlan: boolean;
}

/** The id the store gives the text still streaming in (and a stream error's text). */
export const STREAMING_MESSAGE_ID = "streaming-agent-message";

/** The tool that writes Curri's plan. */
export const PLAN_TOOL = "write_todo";

/** `metadata.type` of the note the chat adds when the user stops a run. */
export const STOPPED_NOTE_TYPE = "stopped_note";

export const STOPPED_NOTE_TEXT = "Stopped. Nothing after the last finished step was kept.";

/** Longer outputs are data (a job description, a CV), not an error message: their text is not searched for error words. */
const ERROR_TEXT_MAX_LENGTH = 500;

const ERROR_PATTERNS = ["error:", "failed to", "exception:"];

const toolName = (message: ChatMessage) =>
  typeof message.metadata?.tool_name === "string" ? message.metadata.tool_name : undefined;

const isToolCallMessage = (message: ChatMessage) =>
  message.metadata?.type === "tool_call" || message.role === "TOOL_CALL";

const isToolResultMessage = (message: ChatMessage) =>
  message.metadata?.type === "tool_result" || message.role === "TOOL_RESULT";

/** A message between Curri's specialists: kept out of the turn, shown as gathered context. */
export function isSpecialistToolMessage(message: ChatMessage): boolean {
  const name = toolName(message);
  return (message.role === "TOOL_CALL" || message.role === "TOOL_RESULT") && !!name && isSpecialistMessageTool(name);
}

const toolCallId = (message: ChatMessage) => String(message.metadata?.tool_call_id || message.id);

/** Every text a tool result could carry an error in. */
function resultText(toolResult: ChatMessage): string {
  const contents: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === "string") {
      contents.push(value);
    } else if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      if (record.error) contents.push(String(record.error));
      if (record.output) contents.push(String(record.output));
    }
  };
  collect(toolResult.content);
  collect(toolResult.metadata?.tool_output);
  return contents.join(" ");
}

/**
 * The state of a tool call: from its result when there is one (an error by
 * its status, an `error` field, or error text in a short output), else from
 * the tool state manager, else still running while its run goes on.
 */
export function toolRunState(toolResult: ChatMessage | undefined, toolState?: ToolState, running = true): ToolRunState {
  if (!toolResult) {
    const state = toolState?.state ?? "loading";
    return state === "loading" && !running ? "stopped" : state;
  }
  const text = resultText(toolResult).toLowerCase();
  const hasError =
    (text.length <= ERROR_TEXT_MAX_LENGTH && ERROR_PATTERNS.some((pattern) => text.includes(pattern))) ||
    toolResult.metadata?.status === "error" ||
    !!(toolResult.metadata?.tool_output as Record<string, unknown> | undefined)?.error;
  return hasError ? "error" : "success";
}

/** A summary message's state: pending while it runs, an error by its text. */
function summaryState(message: ChatMessage): Exclude<ToolRunState, "stopped"> {
  if (message.status === "pending") return "loading";
  const text =
    typeof message.content === "string" ? message.content : String((message.content as Record<string, unknown>)?.error ?? "");
  return text.includes("Failed to summarize") || text.includes("Error:") ? "error" : "success";
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() !== "" ? value : undefined);

/** A label for an item from its fields, when it has none of its own. */
function itemLabel(type: ChatContextItem["type"], data: Record<string, unknown>): string {
  switch (type) {
    case "cv":
      return text(data.cvName) ?? "CV";
    case "job": {
      const title = text(data.jobTitle);
      const company = text(data.companyName);
      return title && company ? `${title} at ${company}` : title ?? company ?? "Job";
    }
    case "template":
      return text(data.templateName) ?? "Template";
    case "line":
      return text(data.lineText) ?? "CV line";
    case "profile":
      return text(data.entry) ?? "Your profile";
  }
}

const ITEM_TYPES = Object.keys(CONTEXT_TYPE_LABELS) as ChatContextItem["type"][];

/**
 * The items a context stands for: its `items` list (newer clients), or, for
 * the single object older messages carry, a CV, job, template, line or
 * profile entry made from its fields.
 */
export function contextItemsFrom(context: unknown): ChatContextItem[] {
  if (!context || typeof context !== "object") return [];
  const record = context as Record<string, unknown>;
  const make = (type: ChatContextItem["type"], data: Record<string, unknown>, index: number): ChatContextItem => ({
    id: `sent-${type}-${index}`,
    type,
    data,
    label: text(data.label) ?? itemLabel(type, data),
    timestamp: 0,
  });

  if (Array.isArray(record.items)) {
    return record.items
      .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      .filter((item) => ITEM_TYPES.includes(item.type as ChatContextItem["type"]))
      .map((item, index) => make(item.type as ChatContextItem["type"], item, index));
  }

  const items: ChatContextItem[] = [];
  const hasJob = !!(text(record.jobTitle) || text(record.companyName) || text(record.jobDescription));
  if (text(record.cvId) || text(record.cvName)) {
    items.push(make("cv", record, items.length));
  } else if (hasJob) {
    items.push(make("job", record, items.length));
  }
  if (text(record.templateId) && items.length === 0) items.push(make("template", record, items.length));
  if (record.type === "line" && text(record.lineText)) items.push(make("line", record, items.length));
  if (record.type === "profile" && text(record.entry)) items.push(make("profile", record, items.length));
  return items;
}

/** "CV: Backend CV, Job: Staff Engineer at Beta". */
export function describeContextItems(items: ChatContextItem[]): string {
  return items.map((item) => `${CONTEXT_TYPE_LABELS[item.type]}: ${item.label}`).join(", ");
}

/** The context groups of a turn's specialist messages, by category, as the status bar built them. */
function contextGroupsOf(messages: ChatMessage[]): ContextGroup[] {
  const groups = new Map<string, ContextGroup>();
  for (const message of messages) {
    if (!isSpecialistToolMessage(message)) continue;
    const meta = message.metadata?.context_metadata as ContextMetadata | undefined;
    if (!meta?.category || !meta.agent) continue;
    const group = groups.get(meta.category) ?? { category: meta.category, agent: meta.agent, items: [], expanded: false };
    group.items.push({
      id: message.id,
      agent: meta.agent,
      category: meta.category,
      itemLabel: meta.item_label,
      messageType: meta.item_id,
      rawData: meta.raw_data,
      timestamp: new Date(message.timestamp).getTime(),
    });
    groups.set(meta.category, group);
  }
  return Array.from(groups.values());
}

/**
 * The highest positive value in the messages. Live messages carry `credits_used`
 * as a Prisma Decimal, which arrives as a string ("0.4612"), so values go through Number().
 */
const highest = (messages: ChatMessage[], read: (message: ChatMessage) => unknown) => {
  let best: number | null = null;
  for (const message of messages) {
    const raw = read(message);
    const value = typeof raw === "number" || typeof raw === "string" ? Number(raw) : NaN;
    if (Number.isFinite(value) && value > 0 && (best === null || value > best)) best = value;
  }
  return best;
};

/** Splits the messages at each user message: one segment per turn. */
function segments(messages: ChatMessage[]): ChatMessage[][] {
  const result: ChatMessage[][] = [];
  for (const message of messages) {
    if (message.role === "USER" || result.length === 0) result.push([]);
    result[result.length - 1].push(message);
  }
  return result;
}

/**
 * The turns of a conversation. Tool calls pair with their results by
 * `tool_call_id` across all messages; `route_to` steps and the specialists'
 * messages stay out of the parts.
 */
export interface BuildTurnsOptions {
  /** Curri still works on the last turn: its calls without a result are running, not stopped. */
  lastTurnRunning?: boolean;
  /** The turns the user stopped, by their user message's number (1 for the first): each closes with the Stopped note. */
  stoppedTurns?: number[];
}

export function buildTurns(
  messages: ChatMessage[],
  getToolState: (id: string) => ToolState | undefined = () => undefined,
  { lastTurnRunning = true, stoppedTurns = [] }: BuildTurnsOptions = {}
): Turn[] {
  const visible = messages.filter((message) => !isSpecialistToolMessage(message));
  const resultsById = new Map<string, ChatMessage>();
  for (const message of visible) {
    if (isToolResultMessage(message) && message.metadata?.tool_call_id != null) {
      const id = String(message.metadata.tool_call_id);
      if (!resultsById.has(id)) resultsById.set(id, message);
    }
  }

  const allSegments = segments(messages);
  let userCount = 0;
  return allSegments.map((segment, turnIndex) => {
    const user = segment[0].role === "USER" ? segment[0] : null;
    if (user) userCount++;
    const running = lastTurnRunning && turnIndex === allSegments.length - 1;
    const parts: TurnPart[] = [];
    let contextEvent: unknown = null;
    const curri = segment.filter((message) => message !== user && !isSpecialistToolMessage(message));

    for (const group of groupMessages(curri)) {
      group.messages.forEach((message) => {
        // Unique in the turn even when a message repeats (an optimistic copy and the saved one).
        const key = `${message.id || message.role}-${parts.length}`;
        if (message.metadata?.contextChangeEvent === true && message.metadata.context && contextEvent === null) {
          contextEvent = message.metadata.context;
          if (message.role === "SYSTEM") return;
        }
        if (toolName(message) === "route_to") return;

        if (isToolCallMessage(message)) {
          const id = toolCallId(message);
          const toolResult = resultsById.get(id);
          parts.push({ kind: "tool", key: `tool-${id}-${parts.length}`, toolCall: message, toolResult, state: toolRunState(toolResult, getToolState(id), running) });
        } else if (isToolResultMessage(message)) {
          // Shown with its call; a result without one (or of a route_to call) shows nothing.
          return;
        } else if (message.role === "AGENT") {
          parts.push({ kind: "text", key, message });
        } else if (message.role === "ERROR") {
          parts.push({ kind: "error", key, message });
        } else if (message.role === "SYSTEM" && message.agent_type === "summarizer") {
          parts.push({ kind: "summary", key, message, state: summaryState(message) });
        } else if (message.role === "USER") {
          return;
        } else {
          parts.push({ kind: "note", key, message });
        }
      });
    }

    const carried = user?.metadata?.contextItems;
    const sentContext = Array.isArray(carried) ? contextItemsFrom({ items: carried }) : contextItemsFrom(contextEvent);
    if (!user && sentContext.length > 0) parts.unshift({ kind: "context", key: `context-${turnIndex}`, items: sentContext });
    if (user && stoppedTurns.includes(userCount)) {
      parts.push({
        kind: "note",
        key: `stopped-${userCount}`,
        message: { id: `stopped-${userCount}`, role: "SYSTEM", content: STOPPED_NOTE_TEXT, timestamp: "", agent_type: null, metadata: { type: STOPPED_NOTE_TYPE } },
      });
    }

    return {
      id: segment[0].id || `turn-${turnIndex}`,
      user,
      parts,
      sentContext: user ? sentContext : [],
      contextGroups: contextGroupsOf(segment),
      creditsUsed: highest(segment, (message) => message.credits_used),
      elapsedTime: highest(segment, (message) => message.elapsed_time),
      // A failed write left the plan as it was: it does not move the plan here.
      writesPlan: parts.some((part) => part.kind === "tool" && toolName(part.toolCall) === PLAN_TOOL && part.state !== "error"),
    };
  });
}

/**
 * Which turn shows the plan card: the plan is the session's latest todo list,
 * so it belongs to the last turn that wrote it (a `write_todo` call). Todos
 * that arrive with no such call in view (fetched for a chat whose call is
 * not loaded) go to the last turn. -1 without todos or turns.
 */
export function planAnchorIndex(turns: Turn[], todos: TodoItem[]): number {
  if (todos.length === 0 || turns.length === 0) return -1;
  for (let index = turns.length - 1; index >= 0; index--) {
    if (turns[index].writesPlan) return index;
  }
  return turns.length - 1;
}

/**
 * Where the plan card goes in its turn, as the number of parts before it:
 * after Curri's first paragraph when that comes before the plan was written,
 * else just before the first `write_todo` step, else at the top.
 */
export function planInsertIndex(turn: Turn): number {
  const firstText = turn.parts.findIndex((part) => part.kind === "text");
  const firstPlanWrite = turn.parts.findIndex((part) => part.kind === "tool" && toolName(part.toolCall) === PLAN_TOOL);
  if (firstText !== -1 && (firstPlanWrite === -1 || firstText < firstPlanWrite)) return firstText + 1;
  if (firstPlanWrite !== -1) return firstPlanWrite;
  return turn.parts[0]?.kind === "context" ? 1 : 0;
}

/** A `write_todo` step the plan card already shows (not one that failed). */
export function isShownByPlan(part: TurnPart): boolean {
  return part.kind === "tool" && toolName(part.toolCall) === PLAN_TOOL && part.state !== "error";
}

/** The steps a plan counts: its leaf todos, cancelled ones aside. */
export function planSteps(todos: TodoItem[]): TodoItem[] {
  return getLeafTasks(todos).filter((todo) => todo.status !== "cancelled");
}

export interface TurnSummary {
  steps: number;
  creditsUsed: number | null;
  elapsedTime: number | null;
  contextCount: number;
}

/** What the turn's closing line says. With the plan in the turn, its steps count; else its tool steps. */
export function summarizeTurn(turn: Turn, planStepCount: number | null): TurnSummary {
  return {
    steps: planStepCount ?? turn.parts.filter((part) => part.kind === "tool").length,
    creditsUsed: turn.creditsUsed,
    elapsedTime: turn.elapsedTime,
    contextCount: turn.contextGroups.reduce((sum, group) => sum + group.items.length, 0),
  };
}
