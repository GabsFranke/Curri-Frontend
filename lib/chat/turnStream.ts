import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

/**
 * The running turn as one ordered list of elements, built from the stream's block events and the saved
 * rows. An element is created at its `block_start`, keeps its place and its key for the whole run, and
 * only changes its own state. Pure: every function returns a new state (or the same one when nothing changed).
 */

export type TurnElementKind = "thinking" | "text" | "tool_call";

/** thinking and text: streaming, done. tool_call: writing, running, then done, failed, rejected or stopped. */
export type TurnElementState =
  | "streaming"
  | "done"
  | "writing"
  | "running"
  | "failed"
  | "rejected"
  | "stopped";

export interface TurnAgent {
  name: string;
  /** Null for Curri's own blocks; the `task` tool call's id for a started Curri's. */
  parentToolCallId: string | null;
}

export interface TurnElement {
  key: string;
  callId: string;
  kind: TurnElementKind;
  agent: TurnAgent;
  state: TurnElementState;
  /** Streamed text of a thinking or text block; the saved text or reasoning once the row arrives. */
  text: string;
  /** A tool call's parsed input; null while it is being written, or when it could not be parsed. */
  input: Record<string, unknown> | null;
  /** True when the tool call's input could not be parsed (`block_end` sent `invalid`). */
  invalid: boolean;
  toolName: string | null;
  /** The saved row with this element's key (AGENT, TOOL_CALL). */
  row: ChatMessage | null;
  /** A tool call's saved TOOL_RESULT row. */
  result: ChatMessage | null;
  /** A thinking element's seconds, once its row arrived (`metadata.reasoning_seconds`). */
  seconds: number | null;
  /** When the element began, in ms: the client clock for streamed blocks, the row's time for saved ones. */
  at: number;
}

export interface TurnStream {
  /** The SSE id of the last event applied; events with an id at or below it are ignored. */
  lastSeq: number;
  elements: TurnElement[];
}

export const EMPTY_TURN_STREAM: TurnStream = { lastSeq: 0, elements: [] };

export interface BlockStartData {
  key: string;
  callId: string;
  blockIndex?: number;
  kind: TurnElementKind;
  agent?: Partial<TurnAgent> | null;
  toolName?: string;
  toolCallId?: string;
}
export interface BlockDeltaData {
  key: string;
  text: string;
}
export interface BlockEndData {
  key: string;
  input?: Record<string, unknown> | null;
  invalid?: boolean;
}

/** One SSE message: its id (null when the server sent none), the event name and its data. */
export interface TurnEventInput {
  id: number | null;
  event: string;
  data: unknown;
  /** The client clock of the event in ms; Date.now() when absent. */
  at?: number;
}

/** The numeric SSE id of a message (`MessageEvent.lastEventId`); null when it has none. */
export function parseSseId(lastEventId: unknown): number | null {
  if (typeof lastEventId !== "string" || lastEventId === "") return null;
  const id = Number(lastEventId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);

/** Longer outputs are data (a job description, a CV), not an error message: their text is not searched for error words. */
const ERROR_TEXT_MAX_LENGTH = 500;

const ERROR_PATTERNS = ["error:", "failed to", "exception:"];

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
 * The text rule for results saved without `metadata.status`: an error by
 * its status, an `error` field, or error text in a short output.
 */
export function toolRunState(toolResult: ChatMessage): "success" | "error" {
  const text = resultText(toolResult).toLowerCase();
  const hasError =
    (text.length <= ERROR_TEXT_MAX_LENGTH && ERROR_PATTERNS.some((pattern) => text.includes(pattern))) ||
    toolResult.metadata?.status === "error" ||
    !!(toolResult.metadata?.tool_output as Record<string, unknown> | undefined)?.error;
  return hasError ? "error" : "success";
}

/** A tool result's state: its `metadata.status`, else the text rule (as the turn model reads it). */
function resultState(row: ChatMessage): TurnElementState {
  const status = row.metadata?.status;
  if (status === "ok") return "done";
  if (status === "rejected") return "rejected";
  if (status === "error") return "failed";
  return toolRunState(row) === "error" ? "failed" : "done";
}

const agentOfRow = (row: ChatMessage): TurnAgent => ({
  name: str(row.agent_type) ?? "",
  parentToolCallId: str(row.metadata?.parent_tool_call_id),
});

/** The time of a saved row in ms; `fallback` when it has none. */
const rowTime = (row: ChatMessage, fallback: number): number => {
  const time = new Date(row.timestamp).getTime();
  return Number.isFinite(time) ? time : fallback;
};

const newElement = (
  key: string,
  callId: string,
  kind: TurnElementKind,
  agent: TurnAgent,
  state: TurnElementState,
  at: number
): TurnElement => ({
  key,
  callId,
  kind,
  agent,
  state,
  text: "",
  input: null,
  invalid: false,
  toolName: null,
  row: null,
  result: null,
  seconds: null,
  at,
});

/** Replaces the elements that `patch` returns a new value for. */
function mapElements(elements: TurnElement[], patch: (element: TurnElement) => TurnElement): TurnElement[] {
  let changed = false;
  const next = elements.map((element) => {
    const patched = patch(element);
    if (patched !== element) changed = true;
    return patched;
  });
  return changed ? next : elements;
}

/** The streaming elements become done, the tool calls still being written or run become stopped. */
export function finishTurnStream(state: TurnStream): TurnStream {
  const elements = mapElements(state.elements, (element) => {
    if (element.state === "streaming") return { ...element, state: "done" };
    if (element.state === "writing" || element.state === "running") return { ...element, state: "stopped" };
    return element;
  });
  return elements === state.elements ? state : { ...state, elements };
}

/**
 * A row that carries a model call's reasoning fills that call's thinking element (streamed, or made
 * earlier); a call with none gets one, placed before the call's first element, else at the end.
 */
function applyReasoning(elements: TurnElement[], row: ChatMessage, callId: string, at: number): TurnElement[] {
  const reasoning = str(row.metadata?.reasoning);
  if (!reasoning) return elements;
  const seconds = typeof row.metadata?.reasoning_seconds === "number" ? row.metadata.reasoning_seconds : null;
  if (elements.some((e) => e.callId === callId && e.kind === "thinking")) {
    return mapElements(elements, (e) => (e.callId === callId && e.kind === "thinking" ? { ...e, text: reasoning, state: "done", seconds } : e));
  }
  const thinking = { ...newElement(`${callId}:thinking`, callId, "thinking", agentOfRow(row), "done", rowTime(row, at)), text: reasoning, seconds };
  const first = elements.findIndex((e) => e.callId === callId);
  return first === -1 ? [...elements, thinking] : [...elements.slice(0, first), thinking, ...elements.slice(first)];
}

function applyAgentRow(elements: TurnElement[], row: ChatMessage, at: number): TurnElement[] {
  const key = str(row.metadata?.key);
  const callId = str(row.metadata?.call_id) ?? (key ? key.replace(/:text$/, "") : row.id);
  const content = typeof row.content === "string" ? row.content : "";

  const hasText = elements.some((e) => e.callId === callId && e.kind === "text");
  let next = mapElements(elements, (e) => (e.callId === callId && e.kind === "text" ? { ...e, row } : e));
  if (!hasText && content !== "") {
    const elementKey = key ?? row.id;
    // The same row seen twice (a rejoin) finds its element by key.
    if (next.some((e) => e.key === elementKey)) next = mapElements(next, (e) => (e.key === elementKey ? { ...e, row } : e));
    else next = [...next, { ...newElement(elementKey, callId, "text", agentOfRow(row), "done", rowTime(row, at)), text: content, row }];
  }
  const filled = applyReasoning(next, row, callId, at);
  // A reply of reasoning only has no text element: its thinking keeps the row, which carries the call's time and cost.
  if (hasText || content !== "") return filled;
  return mapElements(filled, (e) => (e.callId === callId && e.kind === "thinking" ? { ...e, row } : e));
}

function applyToolCallRow(elements: TurnElement[], row: ChatMessage, at: number): TurnElement[] {
  const key = str(row.metadata?.key) ?? str(row.metadata?.tool_call_id) ?? row.id;
  const input = row.metadata?.tool_input;
  const parsed = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : null;
  const toolName = str(row.metadata?.tool_name);
  const existing = elements.find((e) => e.key === key);
  const callId = existing?.callId || str(row.metadata?.call_id) || row.id;

  const next = existing
    ? mapElements(elements, (e) =>
        e.key === key ? { ...e, row, input: e.input ?? (e.invalid ? null : parsed), toolName: e.toolName ?? toolName } : e
      )
    : [...elements, { ...newElement(key, callId, "tool_call", agentOfRow(row), "running", rowTime(row, at)), row, input: parsed, toolName }];
  return applyReasoning(next, row, callId, at);
}

function applyToolResultRow(elements: TurnElement[], row: ChatMessage, at: number): TurnElement[] {
  const key = str(row.metadata?.key) ?? str(row.metadata?.tool_call_id);
  if (!key) return elements;
  const state = resultState(row);
  const existing = elements.find((e) => e.key === key);
  const callId = existing?.callId || str(row.metadata?.call_id) || row.id;

  const next = existing
    ? mapElements(elements, (e) => (e.key === key ? { ...e, result: row, state } : e))
    : [...elements, { ...newElement(key, callId, "tool_call", agentOfRow(row), state, rowTime(row, at)), result: row, toolName: str(row.metadata?.tool_name) }];
  return applyReasoning(next, row, callId, at);
}

function applyEvent(state: TurnStream, event: string, data: unknown, at: number): TurnStream {
  switch (event) {
    case "block_start": {
      const d = data as BlockStartData;
      if (!d?.key || state.elements.some((e) => e.key === d.key)) return state;
      const agent: TurnAgent = { name: str(d.agent?.name) ?? "", parentToolCallId: str(d.agent?.parentToolCallId) };
      const element = newElement(d.key, d.callId ?? "", d.kind, agent, d.kind === "tool_call" ? "writing" : "streaming", at);
      return { ...state, elements: [...state.elements, { ...element, toolName: str(d.toolName) }] };
    }
    case "block_delta": {
      const d = data as BlockDeltaData;
      if (!d?.key || !d.text) return state;
      const elements = mapElements(state.elements, (e) =>
        e.key === d.key && e.kind !== "tool_call" && e.state === "streaming" ? { ...e, text: e.text + d.text } : e
      );
      return elements === state.elements ? state : { ...state, elements };
    }
    case "block_end": {
      const d = data as BlockEndData;
      if (!d?.key) return state;
      const elements = mapElements(state.elements, (e) => {
        if (e.key !== d.key) return e;
        if (e.kind !== "tool_call") return e.state === "streaming" ? { ...e, state: "done" } : e;
        if (e.state !== "writing") return e;
        const invalid = d.invalid === true || d.input === null;
        return { ...e, state: "running", input: invalid ? null : (d.input ?? {}), invalid };
      });
      return elements === state.elements ? state : { ...state, elements };
    }
    case "message": {
      const row = data as ChatMessage;
      if (!row) return state;
      let elements = state.elements;
      if (row.role === "AGENT") elements = applyAgentRow(elements, row, at);
      else if (row.role === "TOOL_CALL") elements = applyToolCallRow(elements, row, at);
      else if (row.role === "TOOL_RESULT") elements = applyToolResultRow(elements, row, at);
      return elements === state.elements ? state : { ...state, elements };
    }
    case "end":
    case "error":
      return finishTurnStream(state);
    default:
      return state;
  }
}

/**
 * Applies one SSE message to the turn. An event whose id is at or below the last applied one is ignored
 * (a replay, a duplicate). Events the turn does not use (tokens, UI actions) only advance the id.
 */
export function applyTurnEvent(state: TurnStream, input: TurnEventInput): TurnStream {
  if (input.id !== null && input.id <= state.lastSeq) return state;
  const next = applyEvent(state, input.event, input.data, input.at ?? Date.now());
  if (input.id === null) return next;
  return next === state ? { ...state, lastSeq: input.id } : { ...next, lastSeq: input.id };
}

/** Applies a batch of SSE messages in order. */
export function applyTurnEvents(state: TurnStream, inputs: TurnEventInput[]): TurnStream {
  return inputs.reduce(applyTurnEvent, state);
}
