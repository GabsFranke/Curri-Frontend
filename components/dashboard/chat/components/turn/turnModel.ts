import { ChatMessage } from "../../types/chat.types";
import { EMPTY_TURN_STREAM, applyTurnEvents, toolRunState, type TurnElement } from "@/lib/chat/turnStream";
import { isLegacyOrchestrationTool } from "@/lib/chat/constants";
import { getLeafTasks } from "@/lib/chat/taskUtils";
import type { TodoItem } from "@/hooks/useTodoState";
import { CONTEXT_TYPE_LABELS, type ChatContextItem } from "@/store/chatContextStore";
import { englishChat, type ChatTranslator } from "../../chatText";

/**
 * A turn of the chat: the user's message, then everything Curri did for it up
 * to the next user message, in arrival order as stretches of work (thinking,
 * skills, steps, started Curris) and Curri's messages between them, then the
 * result cards. Live and saved turns are laid out by the same builder, from
 * the same elements.
 */

// ---------------------------------------------------------------- types

/** `stopped`: the call never got a result and its run is over (stopped, or it failed). */
export type StepState = "running" | "done" | "failed" | "rejected" | "stopped";

export type Area =
  | "template-read"
  | "template-write"
  | "cv-read"
  | "cv-write"
  | "profile-read"
  | "profile-write"
  | "job"
  | "files"
  | "reads"
  | "other";

export interface Step {
  id: string;
  name: string;
  area: Area;
  /** What the row says, in the step's state ("Writing the experience section", "Wrote the experience section"). */
  label: string;
  state: StepState;
  /** The file or thing it worked on, in words ("Experience section"), when there is one. */
  target: string | null;
  input: Record<string, unknown>;
  output: string | null;
  images: string[];
  /** The row's place in the turn: later steps have higher values. */
  order: number;
  templateId: string | null;
  cvId: string | null;
}

export type WorkItem =
  | { type: "thinking"; key: string; text: string; seconds: number | null; live: boolean }
  /** Skills Curri followed, consecutive reads merged. */
  | { type: "skills"; key: string; names: string[] }
  /** Curri's text before more steps: what it is about to do. */
  | { type: "narration"; key: string; text: string }
  /** 2+ consecutive steps on the same kind of thing. */
  | { type: "group"; key: string; area: Area; title: string; state: StepState; steps: Step[]; issues: number; fixed: number }
  | { type: "step"; key: string; step: Step }
  /** Consecutive reads of a template's preview pages: the images Curri saw. */
  | { type: "preview"; key: string; state: StepState; pages: string[]; label: string; templateId: string | null }
  /** A started Curri: its own work, then its report. */
  | { type: "lane"; key: string; title: string; brief: string; state: StepState; items: WorkItem[]; steps: number; report: string | null };

export interface ResultCard {
  kind: "template" | "cv" | "profile";
  key: string;
  /** The template or CV id; null for the profile. */
  id: string | null;
  title: string;
  href: string;
  /** What changed, by past-tense step label. */
  changes: string[];
  /** A template's last preview page. */
  image: string | null;
}

/** A line between turns, a summary, an error or the Stopped note. `before` events sit above Curri's work. */
export type TurnEvent =
  | { kind: "divider"; key: string; text: string; before: boolean }
  | { kind: "summary"; key: string; message: ChatMessage; state: "loading" | "success" | "error"; before: boolean }
  | { kind: "error"; key: string; message: ChatMessage; before: boolean }
  | { kind: "stopped"; key: string; text: string; before: false };

/** A stretch of work: thinking, skills, steps and started Curris between two messages. One Fold. */
export interface Stretch {
  type: "stretch";
  /** The key of the stretch's first element. */
  key: string;
  items: WorkItem[];
  /** Tool steps, started Curris' included; the plan's own calls and skill reads are not steps. */
  steps: number;
  /** The stretch's duration in seconds: the run's total at its end less the total before it. */
  seconds: number | null;
  /** The stretch's cost in cents, the same way. */
  cost: number | null;
  /** When its first element began, in ms: the running clock. */
  startedAt: number;
  /** The stretch wrote Curri's plan (a `write_todo` call that did not fail). */
  writesPlan: boolean;
  /** The turn runs and this is its last block: the work line shows what Curri does now. */
  running: boolean;
}

/** One text block of Curri, in place; the last one of a turn is the answer. */
export interface MessageBlock {
  type: "message";
  /** The element's key, from its first byte. */
  key: string;
  text: string;
  /** Still streaming in. */
  live: boolean;
  /** The message's time, for its hover. */
  at: string;
}

export type TurnBlock = Stretch | MessageBlock;

export interface Turn {
  id: string;
  user: ChatMessage | null;
  /** What the user's message carried, from the message itself or the turn's context event. */
  sentContext: ChatContextItem[];
  status: "running" | "done";
  /** The turn's first message time in ms. */
  startedAt: number;
  /** What Curri does now (meaningful while running). */
  activity: string;
  /** The run's duration in seconds: the highest `elapsed_time`. */
  seconds: number | null;
  /** The run's cost in cents: `credits_used` is the run's running total, so the turn's highest value. */
  cost: number | null;
  /** Tool steps of the whole turn. */
  steps: number;
  blocks: TurnBlock[];
  /** The key of the stretch that shows the plan; null without stretches. */
  planKey: string | null;
  results: ResultCard[];
  events: TurnEvent[];
  /** The turn wrote Curri's plan (a `write_todo` call that did not fail). */
  writesPlan: boolean;
}

// ---------------------------------------------------------------- constants

/** The id the store gives the text still streaming in (and a stream error's text). */
export const STREAMING_MESSAGE_ID = "streaming-agent-message";

/** The tool that writes Curri's plan. */
export const PLAN_TOOL = "write_todo";

const PLAN_TOOLS = [PLAN_TOOL, "read_todo"];

/** `metadata.type` of the system rows shown as a line between turns. */
const DIVIDER_TYPES = ["context_summarized", "model_fallback"];

const CV_READ = ["get_cv_by_id", "list_user_cvs", "list_available_cv_templates"];
const PROFILE_READ = ["get_user_profile", "get_about_me", "get_skills_summary", "get_profile_section", "list_profile_section_items", "get_section_item", "search_profile", "search_profile_for_job"];
const JOB = ["get_job", "analyze_job"];
const TEMPLATE_READ = ["get_template_by_id", "list_available_templates", "list_user_templates", "list_all_styles", "get_top_styles", "get_styles_by_names"];
const FILE_READ = ["read_file", "ls", "glob", "grep"];
const FILE_WRITE = ["write_file", "edit_file"];

/** The skills with a name of their own in the messages; any other shows its folder name in words. */
const SKILLS = ["template", "template-design", "cv", "cv-tailoring", "job-analysis", "profile", "profile-coaching", "profile-interview", "resume-import"] as const;
const isSkill = (folder: string): folder is (typeof SKILLS)[number] => (SKILLS as readonly string[]).includes(folder);

const isRead = (name: string) => [...FILE_READ, ...CV_READ, ...PROFILE_READ, ...JOB, ...TEMPLATE_READ].includes(name);

/** Tools that came without their own message have a label in the messages, in the step's state (running, done). */
const FALLBACK_TOOLS = ["get_template_by_id", "list_user_cvs", "get_cv_by_id", "get_user_profile", "get_job", "analyze_job", "search_profile_for_job"] as const;
const isFallbackTool = (name: string): name is (typeof FALLBACK_TOOLS)[number] => (FALLBACK_TOOLS as readonly string[]).includes(name);

/** The file tools, each with a label for working on a thing and one for failing at it. */
const FILE_TOOLS = ["read_file", "write_file", "edit_file", "ls", "glob", "grep"] as const;
const isFileTool = (name: string): name is (typeof FILE_TOOLS)[number] => (FILE_TOOLS as readonly string[]).includes(name);

export { toolRunState };

// ---------------------------------------------------------------- message reads

const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() !== "" ? value : undefined);

/** The tool's name: its metadata, else the last word of the call's text. */
export function toolNameOf(toolCall: ChatMessage): string {
  if (typeof toolCall.metadata?.tool_name === "string") return toolCall.metadata.tool_name;
  if (typeof toolCall.content !== "string") return "Tool";
  const trailing = toolCall.content.match(/([a-z_]+)$/);
  if (trailing) return trailing[1];
  const using = toolCall.content.match(/Using tool:\s*([a-zA-Z_]+)/);
  return using ? using[1] : "unknown_tool";
}

const isToolCallMessage = (message: ChatMessage) => message.metadata?.type === "tool_call" || message.role === "TOOL_CALL";

const isToolResultMessage = (message: ChatMessage) => message.metadata?.type === "tool_result" || message.role === "TOOL_RESULT";

/** A routing step or specialist message from a chat saved before the single agent: kept out of the turn. */
function isLegacyOrchestrationMessage(message: ChatMessage): boolean {
  const name = typeof message.metadata?.tool_name === "string" ? message.metadata.tool_name : undefined;
  return (message.role === "TOOL_CALL" || message.role === "TOOL_RESULT") && !!name && isLegacyOrchestrationTool(name);
}

const inputOf = (toolCall: ChatMessage): Record<string, unknown> => {
  const input = toolCall.metadata?.tool_input;
  return input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
};

/** The text of a message's content, or the JSON of a content that is not text. */
const contentText = (message: ChatMessage) => (typeof message.content === "string" ? message.content : JSON.stringify(message.content));

/** A result's state: its `metadata.status`, else the text rule. */
function resultState(toolResult: ChatMessage): "done" | "failed" | "rejected" {
  const status = toolResult.metadata?.status;
  if (status === "ok") return "done";
  if (status === "rejected") return "rejected";
  if (status === "error") return "failed";
  return toolRunState(toolResult) === "error" ? "failed" : "done";
}

/** A result's output as text; null when it has none. */
function outputOf(toolResult: ChatMessage | undefined): string | null {
  const output = toolResult?.metadata?.tool_output;
  if (typeof output === "string") return output.trim() === "" ? null : output;
  if (output && typeof output === "object") {
    const record = output as Record<string, unknown>;
    return str(record.output) ?? str(record.error) ?? JSON.stringify(output);
  }
  return null;
}

/** A summary message's state: pending while it runs, an error by its text. */
function summaryState(message: ChatMessage): "loading" | "success" | "error" {
  if (message.status === "pending") return "loading";
  const text = typeof message.content === "string" ? message.content : String((message.content as Record<string, unknown>)?.error ?? "");
  return text.includes("Failed to summarize") || text.includes("Error:") ? "error" : "success";
}

// ---------------------------------------------------------------- context

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() !== "" ? value : undefined);

/** A label for an item from its fields, when it has none of its own. */
function itemLabel(type: ChatContextItem["type"], data: Record<string, unknown>, t: ChatTranslator): string {
  switch (type) {
    case "cv":
      return text(data.cvName) ?? t("context.fallback.cv");
    case "job": {
      const title = text(data.jobTitle);
      const company = text(data.companyName);
      return title && company ? t("context.jobAt", { title, company }) : title ?? company ?? t("context.fallback.job");
    }
    case "template":
      return text(data.templateName) ?? t("context.fallback.template");
    case "line":
      return text(data.lineText) ?? t("context.fallback.line");
    case "profile":
      return text(data.entry) ?? t("context.fallback.profile");
  }
}

const ITEM_TYPES = Object.keys(CONTEXT_TYPE_LABELS) as ChatContextItem["type"][];

/**
 * The items a context stands for: its `items` list (newer clients), or, for
 * the single object older messages carry, a CV, job, template, line or
 * profile entry made from its fields.
 */
export function contextItemsFrom(context: unknown, t: ChatTranslator = englishChat): ChatContextItem[] {
  if (!context || typeof context !== "object") return [];
  const record = context as Record<string, unknown>;
  const make = (type: ChatContextItem["type"], data: Record<string, unknown>, index: number): ChatContextItem => ({
    id: `sent-${type}-${index}`,
    type,
    data,
    label: text(data.label) ?? itemLabel(type, data, t),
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
export function describeContextItems(items: ChatContextItem[], t: ChatTranslator = englishChat): string {
  return items.map((item) => t("context.item", { type: t(`context.type.${item.type}`), label: item.label })).join(", ");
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

// ---------------------------------------------------------------- labels

const words = (key: string) => key.replace(/_/g, " ");
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Adding your Curri project" -> "Added your Curri project". Backend labels are English, so this is English too. */
export function pastTense(label: string): string {
  const [first, ...rest] = label.split(" ");
  const irregular: Record<string, string> = {
    Reading: "Read", Writing: "Wrote", Rewriting: "Rewrote", Finding: "Found", Making: "Made", Building: "Built",
    Getting: "Got", Setting: "Set", Putting: "Put", Cutting: "Cut", Keeping: "Kept", Choosing: "Chose", Taking: "Took",
  };
  let past = irregular[first];
  if (!past && /ing$/.test(first)) {
    const stem = first.slice(0, -3);
    past = /y$/.test(stem) ? `${stem.slice(0, -1)}ied` : /e$/.test(stem) ? `${stem}d` : `${stem}ed`;
  }
  return past ? [past, ...rest].join(" ") : label;
}

const pathOf = (input: Record<string, unknown>) =>
  [input.file_path, input.path, input.pattern].find((v): v is string => typeof v === "string") ?? "";

const templateIdOf = (path: string): string | null => /^\/templates\/([^/]+)/.exec(path)?.[1] ?? null;

/** The page a template's preview file shows (preview.png is page 1); null for any other path. */
function previewPageOf(path: string): number | null {
  const match = /^\/templates\/[^/]+\/preview(?:-(\d+))?\.png$/.exec(path);
  return match ? Number(match[1] ?? 1) : null;
}

/** A template file in words: `text` ("Experience section") names it, `thing` ("the experience section") stands in a sentence. */
interface TemplateTarget {
  text: string;
  thing: string;
}

function templateTarget(path: string, t: ChatTranslator): TemplateTarget | null {
  const rel = path.replace(/^\/templates\/[^/]+\/?/, "");
  if (rel === "" || rel === "sections" || rel === "sections/") return null;
  if (rel === "variables.json") return { text: t("turn.target.variables"), thing: t("turn.thing.variables") };
  if (rel === "layout.hbs") return { text: t("turn.target.layout"), thing: t("turn.thing.layout") };
  if (rel === "styles.css") return { text: t("turn.target.styles"), thing: t("turn.thing.styles") };
  const page = previewPageOf(path);
  if (page !== null) return { text: t("turn.target.preview", { page }), thing: t("turn.thing.preview", { page }) };
  const section = /^sections\/(\w+)\.(hbs|css)$/.exec(rel);
  if (section) {
    const name = words(section[1]);
    const key = section[2] === "css" ? "sectionStyles" : "section";
    return { text: t(`turn.target.${key}`, { name: capitalize(name) }), thing: t(`turn.thing.${key}`, { name: lowerFirst(name) }) };
  }
  return { text: rel, thing: t("turn.thing.file", { name: lowerFirst(rel) }) };
}

/** What a file tool works on, in a sentence: the template file, else the section files or the template files. */
const thingOf = (target: TemplateTarget | null, path: string, t: ChatTranslator): string =>
  target?.thing ?? (path.includes("/sections") ? t("turn.thing.sectionFiles") : t("turn.thing.templateFiles"));

function areaOf(name: string, input: Record<string, unknown>): Area {
  const path = pathOf(input);
  if (FILE_WRITE.includes(name)) return path.startsWith("/templates/") ? "template-write" : "files";
  if (FILE_READ.includes(name)) return path.startsWith("/templates/") ? "template-read" : "files";
  if (CV_READ.includes(name)) return "cv-read";
  if (TEMPLATE_READ.includes(name)) return "template-read";
  if (PROFILE_READ.includes(name)) return "profile-read";
  if (JOB.includes(name)) return "job";
  if (/_data_tool$|^bulk_/.test(name)) return "profile-write";
  if (/^(add|update|delete)_|^create_cv_metadata$|_section$|_title$/.test(name)) return "cv-write";
  if (["create_template", "set_template_styles"].includes(name)) return "template-write";
  return "other";
}

/** The verb a tool name starts with, as "Failed to <verb>" says it. */
const FAILED_VERBS: Record<string, "fetch" | "load" | "add" | "create" | "update" | "delete" | "remove" | "set" | "generate" | "finalize" | "analyze" | "search" | undefined> = {
  list: "fetch", get: "load", add: "add", create: "create", update: "update", delete: "delete", remove: "remove", upsert: "update",
  set: "set", generate: "generate", finalize: "finalize", analyze: "analyze", search: "search",
};

/** "Failed to update Experience": the tool's verb and object in words, as the chat said it before. */
function failedLabel(name: string, running: string, t: ChatTranslator): string {
  const [verb, ...rest] = name.split("_");
  while (rest.length > 1 && ["tool", "item"].includes(rest[rest.length - 1])) rest.pop();
  const base = FAILED_VERBS[verb];
  if (!base || rest.length === 0 || ["tool", "item"].includes(rest[0])) return t("turn.failedSuffix", { label: running });
  return t(`turn.failedTo.${base}`, { object: rest.map(capitalize).join(" ") });
}

/** The step's label in its state: its own message, else one made from the file it works on. */
function labelOf(name: string, input: Record<string, unknown>, own: string | undefined, state: StepState, t: ChatTranslator, failedMsg?: string): string {
  if (state === "failed") {
    if (failedMsg) return failedMsg;
    if (isFileTool(name)) {
      const path = pathOf(input);
      const target = path.startsWith("/templates/") ? templateTarget(path, t) : null;
      const page = path.startsWith("/templates/") ? previewPageOf(path) : null;
      if (page !== null) return t("turn.preview.failed", { page });
      return t(`turn.fileFailed.${name}`, { thing: thingOf(target, path, t) });
    }
    return failedLabel(name, labelOf(name, input, own, "running", t), t);
  }
  if (state === "stopped") return t("turn.stoppedSuffix", { label: labelOf(name, input, own, "running", t) });
  // Past tense once done; a running or rejected step keeps saying what it was doing.
  const running = state !== "done";
  if (own) {
    const clean = own.trim().replace(/\s*(\.\.\.|â€¦)$/, "");
    return state === "done" ? pastTense(clean) : clean;
  }
  const path = pathOf(input);
  const target = path.startsWith("/templates/") ? templateTarget(path, t) : null;
  const page = path.startsWith("/templates/") ? previewPageOf(path) : null;
  const tense = running ? "running" : "done";
  if (page !== null) return t(`turn.preview.${tense}`, { page });
  if (isFileTool(name)) return t(`turn.fileTool.${name}.${tense}`, { thing: thingOf(target, path, t) });
  if (name === "task") return t(`turn.task.${tense}`);
  if (isFallbackTool(name)) return t(`turn.fallback.${name}.${tense}`);
  return capitalize(words(name));
}

function groupTitle(area: Area, steps: Step[], state: StepState, t: ChatTranslator): string {
  if (state === "running") {
    return t("turn.groupRunning", { title: t(`turn.groups.${area}.running`), done: steps.filter((s) => s.state !== "running").length, total: steps.length });
  }
  return t(`turn.groups.${area}.done`, { count: steps.length });
}

function combinedState(states: StepState[]): StepState {
  if (states.includes("running")) return "running";
  if (states.includes("stopped")) return "stopped";
  if (states.every((s) => s === "failed")) return "failed";
  return "done";
}

// ---------------------------------------------------------------- turn building

/** The name-based kind two consecutive steps must share to merge: reads of any kind, else the kind of change. Input never changes it. */
const kindByName = (name: string): Area => (isRead(name) ? "reads" : areaOf(name, {}));

/** The skill a `read_file` of /skills/<folder>/... followed; the call row's own `skill` when the path does not say. */
function skillOf(name: string, input: Record<string, unknown>, row: ChatMessage | null): string | undefined {
  const folder = name === "read_file" ? /^\/skills\/([^/]+)\/./.exec(pathOf(input))?.[1] : undefined;
  return folder ?? str(row?.metadata?.skill);
}

/** Steps in the items, started Curris' own included: what "N earlier steps" counts. */
export function countSteps(items: WorkItem[]): number {
  let n = 0;
  for (const item of items) {
    if (item.type === "step" || item.type === "preview") n += 1;
    else if (item.type === "group") n += item.steps.length;
    else if (item.type === "lane") n += 1 + item.steps;
  }
  return n;
}

/** Every work item of the turn, in order (a lane's own items stay inside it). */
export function turnItems(turn: Pick<Turn, "blocks">): WorkItem[] {
  return turn.blocks.flatMap((block) => (block.type === "stretch" ? block.items : []));
}

interface OpenCall {
  name: string;
  input: Record<string, unknown>;
  own: string | undefined;
}

/** Splits the messages at each user message: one segment per turn. */
function segments(messages: ChatMessage[]): ChatMessage[][] {
  const result: ChatMessage[][] = [];
  for (const message of messages) {
    if (message.role === "USER" || result.length === 0) result.push([]);
    result[result.length - 1].push(message);
  }
  return result;
}

/** Tool results by call id, across all messages (a result can come in a later turn than its call). */
function resultsByCallId(messages: ChatMessage[]): Map<string, ChatMessage> {
  const results = new Map<string, ChatMessage>();
  for (const message of messages) {
    if (isLegacyOrchestrationMessage(message)) continue;
    if (isToolResultMessage(message) && message.metadata?.tool_call_id != null) {
      const id = String(message.metadata.tool_call_id);
      if (!results.has(id)) results.set(id, message);
    }
  }
  return results;
}

interface TurnOptions {
  /** The chat's translator: the labels and notes of the turn are made with it. */
  t: ChatTranslator;
  /** Curri still works on this turn: its calls without a result are running, not stopped. */
  running: boolean;
  stopped: boolean;
  /** The turn's number among the user's messages (1 for the first), for the Stopped note. */
  turnIndex: number;
  /** The stream's elements, for the turn the stream carries. */
  stream: TurnElement[];
}

/** Whether `stream` holds the row-made element: a tool call by key, a thinking or text block by its model call. */
const streamHas = (stream: TurnElement[], element: TurnElement) =>
  element.kind === "tool_call" ? stream.some((s) => s.key === element.key) : stream.some((s) => s.callId === element.callId);

/**
 * The turn's elements: the stream's, while it holds them all. After a rejoin the stream replays only the
 * end of the run, so the saved rows it does not hold come first.
 */
function mergeStream(fromRows: TurnElement[], stream: TurnElement[]): TurnElement[] {
  if (stream.length === 0) return fromRows;
  const missing = fromRows.filter((element) => !streamHas(stream, element));
  return missing.length === 0 ? stream : [...missing, ...stream];
}

const elementName = (element: TurnElement): string => element.toolName ?? (element.row ? toolNameOf(element.row) : "unknown_tool");

const elementInput = (element: TurnElement): Record<string, unknown> => element.input ?? (element.row ? inputOf(element.row) : {});

/** A `write_todo` call that did not fail wrote the plan. */
const planWriteHolds = (element: TurnElement, result: ChatMessage | null) =>
  result ? resultState(result) === "done" : element.state !== "failed" && element.state !== "rejected";

/**
 * A row saved before block keys has no call id or key: it gets its place in the turn, so its element keeps its
 * key when a refetch gives the rows new ids (as the key of a row always was).
 */
function placed(message: ChatMessage, index: number): ChatMessage {
  const meta = message.metadata ?? {};
  if (meta.call_id) return message;
  const place = `r${index}`;
  return { ...message, metadata: { ...meta, call_id: place, ...(message.role === "AGENT" && !meta.key && { key: `${place}:text` }) } };
}

type RawBlock =
  | { type: "message"; element: TurnElement; index: number }
  | { type: "stretch"; elements: TurnElement[]; first: number; last: number };

function buildTurn(segment: ChatMessage[], results: Map<string, ChatMessage>, { t, running, stopped, turnIndex, stream }: TurnOptions): Turn {
  const user = segment[0].role === "USER" ? segment[0] : null;
  const events: TurnEvent[] = [];
  const rows: ChatMessage[] = [];
  let contextEvent: unknown = null;
  let seenContent = false;
  const streamed = stream.length > 0;

  segment.forEach((message, index) => {
    if (message === user || isLegacyOrchestrationMessage(message)) return;
    const meta = message.metadata ?? {};
    if (meta.contextChangeEvent === true && meta.context && contextEvent === null) {
      contextEvent = meta.context;
      if (message.role === "SYSTEM") return;
    }

    if (isToolCallMessage(message)) {
      seenContent = true;
      rows.push(placed(message, index));
    } else if (isToolResultMessage(message)) {
      // A result shows with its call; its row may carry a call's thinking.
      rows.push(placed(message, index));
    } else if (message.role === "AGENT") {
      // The stream holds the text still streaming in: the synthetic row stands for it only without a stream.
      if (streamed && message.id === STREAMING_MESSAGE_ID) return;
      if (contentText(message).trim() !== "") seenContent = true;
      rows.push(placed(message, index));
    } else if (message.role === "ERROR") {
      events.push({ kind: "error", key: `error-${index}`, message, before: !seenContent });
    } else if (message.role === "SYSTEM" && message.agent_type === "summarizer") {
      events.push({ kind: "summary", key: `summary-${index}`, message, state: summaryState(message), before: !seenContent });
    } else if (message.role === "SYSTEM" && DIVIDER_TYPES.includes(String(meta.type)) && str(message.content)) {
      events.push({ kind: "divider", key: `divider-${index}`, text: String(message.content), before: !seenContent });
    }
  });

  // Finished turns and the stream's turn go through the same reducer path, so one builder lays out both.
  const fromRows = applyTurnEvents(
    EMPTY_TURN_STREAM,
    rows.map((row) => ({ id: null, event: "message", data: row }))
  ).elements;
  const elements = mergeStream(fromRows, stream);
  const resultOf = (element: TurnElement) => element.result ?? results.get(element.key) ?? null;
  const indexOf = new Map(elements.map((element, index) => [element.key, index]));

  // Started Curris: the elements of a `task` call's agent go into its lane, unless the call is not in view.
  const taskKeys = new Set(elements.filter((e) => e.kind === "tool_call" && elementName(e) === "task").map((e) => e.key));
  const inLane = (element: TurnElement) => element.agent.parentToolCallId !== null && taskKeys.has(element.agent.parentToolCallId);
  const own = elements.filter((element) => !inLane(element));

  const stats = { steps: 0 };
  const open: OpenCall[] = [];

  const stateOf = (element: TurnElement, result: ChatMessage | null, runs: boolean): StepState => {
    if (result) return resultState(result);
    if (element.state === "done" || element.state === "failed" || element.state === "rejected") return element.state;
    return runs && element.state !== "stopped" ? "running" : "stopped";
  };

  const stepOf = (element: TurnElement, runs: boolean): Step => {
    const name = elementName(element);
    const input = elementInput(element);
    const result = resultOf(element);
    const path = pathOf(input);
    const state = stateOf(element, result, runs);
    const images = result?.metadata?.images;
    const target = path.startsWith("/templates/") ? (templateTarget(path, t)?.text ?? null) : null;
    const ownLabel = str(element.row?.metadata?.user_facing_msg);
    // A failed step says what went wrong in the result's own words, when it has them.
    const output = result?.metadata?.tool_output;
    const failedMsg = output && typeof output === "object" ? str((output as Record<string, unknown>).user_facing_msg) : undefined;
    if (state === "running") open.push({ name, input, own: ownLabel });
    return {
      id: element.key,
      name,
      area: areaOf(name, input),
      label: labelOf(name, input, ownLabel, state, t, failedMsg),
      state,
      target,
      input,
      output: outputOf(result ?? undefined),
      images: Array.isArray(images) ? images.filter((src): src is string => typeof src === "string") : [],
      order: indexOf.get(element.key) ?? 0,
      templateId: templateIdOf(path),
      cvId: str(result?.metadata?.cv_id) ?? null,
    };
  };

  /**
   * The items of one run's elements. Where an element goes is decided from its tool name, its agent and its place; its
   * input only refines labels and titles, so an item never changes group while it is written. Reads wait for their
   * input (a skill read or not), which is complete before the next element starts. `runs`: its tool calls may still get a result.
   */
  const buildItems = (scope: TurnElement[], runs: boolean): WorkItem[] => {
    const items: WorkItem[] = [];
    const groupKinds = new Map<string, Area>();
    const previewSteps = new Map<string, Step[]>();
    for (const element of scope) {
      const last = items[items.length - 1];
      if (element.kind === "thinking") {
        if (element.state !== "streaming" && element.text.trim() === "") continue;
        items.push({ type: "thinking", key: element.key, text: element.text, seconds: element.seconds, live: element.state === "streaming" });
        continue;
      }
      if (element.kind === "text") {
        if (element.text.trim() !== "") items.push({ type: "narration", key: element.key, text: element.text });
        continue;
      }

      const name = elementName(element);
      if (PLAN_TOOLS.includes(name)) continue;
      if (element.state === "writing" && FILE_READ.includes(name)) {
        if (runs) open.push({ name, input: {}, own: undefined });
        continue;
      }

      const input = elementInput(element);
      if (FILE_READ.includes(name) && pathOf(input).startsWith("/skills")) {
        const skill = skillOf(name, input, element.row);
        // A listing under /skills carries no skill name: it shows nothing.
        if (!skill) continue;
        const label = isSkill(skill) ? t(`turn.skills.${skill}`) : capitalize(words(skill));
        if (last?.type === "skills") {
          if (!last.names.includes(label)) last.names.push(label);
        } else {
          items.push({ type: "skills", key: element.key, names: [label] });
        }
        continue;
      }

      stats.steps++;
      const result = resultOf(element);

      if (name === "task") {
        const brief = str(input.description) ?? "";
        const before = stats.steps;
        const children = buildItems(
          elements.filter((e) => e.agent.parentToolCallId === element.key),
          runs && !result
        );
        const state = stateOf(element, result, runs);
        if (state === "running") open.push({ name, input, own: undefined });
        const report = typeof result?.metadata?.tool_output === "string" ? outputOf(result) : null;
        items.push({
          type: "lane",
          key: element.key,
          title: brief.split("\n").map((line) => line.trim()).find((line) => line !== "") ?? t("turn.laneTitle"),
          brief,
          state,
          items: children,
          steps: stats.steps - before,
          report,
        });
        continue;
      }

      const step = stepOf(element, runs);
      const kind = kindByName(name);
      if (FILE_READ.includes(name) && previewPageOf(pathOf(step.input)) !== null) {
        // Consecutive preview reads are one item, whatever state the earlier ones are in.
        if (last?.type === "preview") {
          previewSteps.get(last.key)!.push(step);
        } else {
          previewSteps.set(element.key, [step]);
          items.push({ type: "preview", key: element.key, state: step.state, pages: [], label: step.label, templateId: step.templateId });
        }
      } else if (last?.type === "group" && groupKinds.get(last.key) === kind) {
        last.steps.push(step);
      } else if (last?.type === "step" && kindByName(last.step.name) === kind && kind !== "other") {
        groupKinds.set(last.key, kind);
        items[items.length - 1] = { type: "group", key: last.key, area: kind, title: "", state: "done", steps: [last.step, step], issues: 0, fixed: 0 };
      } else {
        items.push({ type: "step", key: element.key, step });
      }
    }

    // States, titles and issues once every step is in: a rejected write followed by a good one to the same file counts as fixed.
    for (const item of items) {
      if (item.type === "preview") {
        const steps = previewSteps.get(item.key)!;
        item.state = combinedState(steps.map((s) => s.state));
        item.pages = steps.flatMap((s) => s.images);
        continue;
      }
      if (item.type !== "group") continue;
      item.state = combinedState(item.steps.map((s) => s.state));
      // The kind said who merges; the title says what they did, from the steps' own input.
      const areas = new Set(item.steps.map((s) => s.area));
      if (areas.size === 1 && item.area !== "reads") item.area = item.steps[0].area;
      item.title = groupTitle(item.area, item.steps, item.state, t);
      const bad = item.steps.filter((s) => s.state === "failed" || s.state === "rejected");
      item.issues = bad.length;
      item.fixed = bad.filter((b) => item.steps.some((s) => s.order > b.order && s.state === "done" && s.target && s.target === b.target)).length;
    }
    return items;
  };

  // Curri's text is a message in place, outside the work; everything else joins the current stretch of work.
  const raw: RawBlock[] = [];
  for (const element of own) {
    const index = indexOf.get(element.key) ?? 0;
    if (element.kind === "text") {
      // A text block counts once it has words: one that streams or ends blank never splits the stretch it sits in.
      if (element.text.trim() === "") continue;
      raw.push({ type: "message", element, index });
      continue;
    }
    const previous = raw[raw.length - 1];
    if (previous?.type === "stretch") {
      previous.elements.push(element);
      previous.last = index;
    } else {
      raw.push({ type: "stretch", elements: [element], first: index, last: index });
    }
  }

  // The latest elapsed time and credits the rows carry, as a running total up to each element.
  let secondsSoFar = 0;
  let costSoFar = 0;
  const totals = elements.map((element) => {
    const carried = [element.row, resultOf(element)].filter((row): row is ChatMessage => row !== null);
    secondsSoFar = Math.max(secondsSoFar, highest(carried, (row) => row.elapsed_time) ?? 0);
    costSoFar = Math.max(costSoFar, highest(carried, (row) => row.credits_used) ?? 0);
    return { seconds: secondsSoFar, cost: costSoFar };
  });

  const blocks: TurnBlock[] = raw.map((block, position) => {
    if (block.type === "message") {
      const { element } = block;
      const live = element.state === "streaming" || (running && element.row?.id === STREAMING_MESSAGE_ID);
      return { type: "message", key: element.key, text: element.text, live, at: element.row?.timestamp || new Date(element.at).toISOString() };
    }
    const before = stats.steps;
    const items = buildItems(block.elements, running);
    // The stretch's work and the message that closes it: the run's totals at its end less those before it.
    const next = raw[position + 1];
    const end = next?.type === "message" ? next.index : block.last;
    const start = block.first > 0 ? totals[block.first - 1] : { seconds: 0, cost: 0 };
    let seconds: number | null = totals[end].seconds - start.seconds;
    if (seconds <= 0) {
      // No saved row carries it yet, in a run still going: the clock of the elements.
      const until = next?.type === "message" ? next.element.at : Math.max(...block.elements.map((e) => e.at));
      const span = Math.round((until - block.elements[0].at) / 1000);
      seconds = running && next && span > 0 ? span : null;
    }
    const cost = totals[end].cost - start.cost;
    return {
      type: "stretch",
      key: block.elements[0].key,
      items,
      steps: stats.steps - before,
      seconds,
      cost: cost > 0 ? cost : null,
      startedAt: block.elements[0].at,
      writesPlan: block.elements.some((e) => elementName(e) === PLAN_TOOL && planWriteHolds(e, resultOf(e))),
      running: running && position === raw.length - 1,
    };
  });

  // What Curri does now.
  const last = elements[elements.length - 1];
  let activity = t("turn.activity.working");
  if (running) {
    const leaves = open.filter((call) => call.name !== "task");
    if (last?.kind === "thinking") activity = t("turn.activity.thinking");
    else if (last?.kind === "text") activity = t("turn.activity.writing");
    else if (last?.kind === "tool_call" && FILE_READ.includes(elementName(last)) && skillOf(elementName(last), elementInput(last), last.row)) activity = t("turn.activity.readingRules");
    else if (leaves.length === 1) activity = labelOf(leaves[0].name, leaves[0].input, leaves[0].own, "running", t);
    else if (leaves.length > 1) {
      const kinds = new Set<Area>(leaves.map((call) => (isRead(call.name) ? "reads" : areaOf(call.name, call.input))));
      activity =
        kinds.size === 1
          ? t("turn.activity.atOnce", { title: t(`turn.groups.${[...kinds][0]}.running`), count: leaves.length })
          : t("turn.activity.workingOnSteps", { count: leaves.length });
    } else if (open.length > 0) activity = t("turn.activity.workingOnIt");
  }

  const carried = user?.metadata?.contextItems;
  const sentContext = Array.isArray(carried) ? contextItemsFrom({ items: carried }, t) : contextItemsFrom(contextEvent, t);
  if (stopped) events.push({ kind: "stopped", key: `stopped-${turnIndex}`, text: t("turn.stoppedNote"), before: false });

  const stretches = blocks.filter((block): block is Stretch => block.type === "stretch");
  return {
    id: segment[0].id || `turn-${turnIndex}`,
    user,
    sentContext,
    status: running ? "running" : "done",
    startedAt: new Date(segment[0].timestamp).getTime(),
    activity,
    seconds: highest(segment, (message) => message.elapsed_time),
    cost: highest(segment, (message) => message.credits_used),
    steps: stats.steps,
    blocks,
    // The plan sits in the first stretch that wrote it, else the first stretch: a place that never changes while the turn runs.
    planKey: (stretches.find((s) => s.writesPlan) ?? stretches[0])?.key ?? null,
    results: resultsOf(turnItems({ blocks }), sentContext, t),
    events,
    // A failed write left the plan as it was: it does not move the plan here.
    writesPlan: stretches.some((s) => s.writesPlan),
  };
}

// ---------------------------------------------------------------- results

/** One card per thing the turn changed: templates (by id), CVs (by id), the profile. */
function resultsOf(items: WorkItem[], sentContext: ChatContextItem[], t: ChatTranslator): ResultCard[] {
  const steps: Step[] = [];
  const previews: Extract<WorkItem, { type: "preview" }>[] = [];
  const collect = (list: WorkItem[]) => {
    for (const item of list) {
      if (item.type === "step") steps.push(item.step);
      else if (item.type === "group") steps.push(...item.steps);
      else if (item.type === "preview") previews.push(item);
      else if (item.type === "lane") collect(item.items);
    }
  };
  collect(items);

  const cards: ResultCard[] = [];
  const done = steps.filter((s) => s.state === "done");
  const byId = (list: Step[], read: (s: Step) => string | null) => {
    const groups = new Map<string, Step[]>();
    for (const step of list) {
      const id = read(step);
      if (id) groups.set(id, [...(groups.get(id) ?? []), step]);
    }
    return groups;
  };

  const templateName = sentContext.find((item) => item.type === "template")?.label ?? t("turn.results.template");
  const lastPage = previews.flatMap((p) => p.pages).at(-1) ?? null;
  for (const [id, list] of byId(done.filter((s) => s.area === "template-write"), (s) => s.templateId)) {
    cards.push({ kind: "template", key: `template-${id}`, id, title: templateName, href: `/dashboard/cv-templates/${id}`, changes: list.map((s) => s.label), image: lastPage });
  }
  for (const [id, list] of byId(done.filter((s) => s.area === "cv-write"), (s) => s.cvId)) {
    cards.push({ kind: "cv", key: `cv-${id}`, id, title: t("turn.results.cv"), href: `/dashboard/my-cvs/${id}`, changes: list.map((s) => s.label), image: null });
  }
  const profile = done.filter((s) => s.area === "profile-write");
  if (profile.length > 0) {
    cards.push({ kind: "profile", key: "profile", id: null, title: t("turn.results.profile"), href: "/dashboard/profile", changes: profile.map((s) => s.label), image: null });
  }
  return cards;
}

// ---------------------------------------------------------------- the conversation

export interface BuildTurnsOptions {
  /** The chat's translator (`useTranslations("chat")`); English without it. */
  t?: ChatTranslator;
  /** Curri still works on the last turn: its calls without a result are running, not stopped. */
  lastTurnRunning?: boolean;
  /** The turns the user stopped, by their user message's number (1 for the first): each closes with the Stopped note. */
  stoppedTurns?: number[];
  /** The stream's elements: the last turn is laid out from them, running or just ended, until the chat reloads. */
  stream?: TurnElement[];
}

const NO_ELEMENTS: TurnElement[] = [];

/** A settled turn with what it was built from: it stands while its messages, its results and its Stopped note do. */
interface SettledTurn {
  segment: ChatMessage[];
  results: Array<ChatMessage | undefined>;
  stopped: boolean;
  turn: Turn;
}

/** Settled turns kept between calls, so a stream frame rebuilds only the last turn. */
export interface TurnCache {
  turns: SettledTurn[];
  /** The locale the kept turns were built in: another locale builds them all again. */
  locale?: string;
}

/** The results a segment's tool calls pair with: a result landing in a later turn must rebuild this one. */
function resultsOfSegment(segment: ChatMessage[], results: Map<string, ChatMessage>): Array<ChatMessage | undefined> {
  const found: Array<ChatMessage | undefined> = [];
  for (const message of segment) {
    const meta = message.metadata;
    if (meta?.call_id != null) found.push(results.get(String(meta.call_id)));
    if (meta?.tool_call_id != null) found.push(results.get(String(meta.tool_call_id)));
  }
  return found;
}

const sameItems = <T>(a: T[], b: T[]) => a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * The turns of a conversation. Tool calls pair with their results by
 * `tool_call_id` across all messages; the legacy routing and specialist rows
 * of old chats stay out of the turns. With a `cache`, a turn before the last
 * is built again only when its messages, results or Stopped note changed.
 */
export function buildTurns(
  messages: ChatMessage[],
  { t = englishChat, lastTurnRunning = true, stoppedTurns = [], stream = NO_ELEMENTS }: BuildTurnsOptions = {},
  cache?: TurnCache
): Turn[] {
  const results = resultsByCallId(messages);
  const all = segments(messages);
  const settled: SettledTurn[] = [];
  let userCount = 0;
  const turns = all.map((segment, turnIndex) => {
    if (segment[0].role === "USER") userCount++;
    const isLast = turnIndex === all.length - 1;
    const stopped = segment[0].role === "USER" && stoppedTurns.includes(userCount);
    const segmentResults = isLast ? [] : resultsOfSegment(segment, results);
    const kept = cache?.turns[turnIndex];
    if (!isLast && kept && kept.stopped === stopped && sameItems(kept.segment, segment) && sameItems(kept.results, segmentResults)) {
      settled.push(kept);
      return kept.turn;
    }
    const turn = buildTurn(segment, results, {
      t,
      running: lastTurnRunning && isLast,
      stopped,
      turnIndex,
      stream: isLast ? stream : NO_ELEMENTS,
    });
    if (!isLast) settled.push({ segment, results: segmentResults, stopped, turn });
    return turn;
  });
  if (cache) cache.turns = settled;
  return turns;
}

/** What Curri does now in the conversation's last turn: the work line's text and the top bar's. */
export function runActivity(messages: ChatMessage[], t: ChatTranslator = englishChat): string {
  const last = segments(messages).at(-1);
  if (!last) return t("turn.activity.working");
  return buildTurn(last, resultsByCallId(messages), { t, running: true, stopped: false, turnIndex: 0, stream: NO_ELEMENTS }).activity;
}

// ---------------------------------------------------------------- plan

/**
 * Which turn shows the plan: the plan is the session's latest todo list,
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

/** The steps a plan counts: its leaf todos, cancelled ones aside. */
export function planSteps(todos: TodoItem[]): TodoItem[] {
  return getLeafTasks(todos).filter((todo) => todo.status !== "cancelled");
}
