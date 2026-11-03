import { ChatMessage } from "../../types/chat.types";
import { isLegacyOrchestrationTool } from "@/lib/chat/constants";
import { getLeafTasks } from "@/lib/chat/taskUtils";
import type { TodoItem } from "@/hooks/useTodoState";
import { CONTEXT_TYPE_LABELS, type ChatContextItem } from "@/store/chatContextStore";

/**
 * A turn of the chat: the user's message, then everything Curri did for it up
 * to the next user message, as the work (thinking, skills, narration, steps,
 * started Curris), the result cards and the answer.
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

export interface Turn {
  id: string;
  user: ChatMessage | null;
  /** What the user's message carried, from the message itself or the turn's context event. */
  sentContext: ChatContextItem[];
  status: "running" | "done";
  /** The turn's first message time in ms, for the running clock. */
  startedAt: number;
  /** What Curri does now (meaningful while running). */
  activity: string;
  /** The run's duration in seconds: the highest `elapsed_time`. */
  seconds: number | null;
  /** The run's cost in cents: `credits_used` is the run's running total, so the turn's highest value. */
  cost: number | null;
  /** Tool steps, started Curris' included; the plan's own calls and skill reads are not steps. */
  steps: number;
  items: WorkItem[];
  results: ResultCard[];
  /** Curri's last text (a finished turn). */
  answer: string | null;
  /** The time of the answer's last message, for its hover. */
  answerAt: string | null;
  /** Text still streaming in, not yet known to be narration or the answer (a running turn). */
  liveText: string | null;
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

/** `metadata.type` of the note the chat adds when the user stops a run. */
export const STOPPED_NOTE_TYPE = "stopped_note";

export const STOPPED_NOTE_TEXT = "Stopped. Nothing after the last finished step was kept.";

/** `metadata.type` of the system rows shown as a line between turns. */
const DIVIDER_TYPES = ["context_summarized", "model_fallback"];

/** Longer outputs are data (a job description, a CV), not an error message: their text is not searched for error words. */
const ERROR_TEXT_MAX_LENGTH = 500;

const ERROR_PATTERNS = ["error:", "failed to", "exception:"];

const CV_READ = ["get_cv_by_id", "list_user_cvs", "list_available_cv_templates"];
const PROFILE_READ = ["get_user_profile", "get_about_me", "get_skills_summary", "get_profile_section", "list_profile_section_items", "get_section_item", "search_profile", "search_profile_for_job"];
const JOB = ["get_job", "analyze_job"];
const TEMPLATE_READ = ["get_template_by_id", "list_available_templates", "list_user_templates", "list_all_styles", "get_top_styles", "get_styles_by_names"];
const FILE_READ = ["read_file", "ls", "glob", "grep"];
const FILE_WRITE = ["write_file", "edit_file"];

export const SKILL_NAMES: Record<string, string> = {
  template: "Templates",
  "template-design": "Template design",
  cv: "CVs",
  "cv-tailoring": "Tailoring",
  "job-analysis": "Job analysis",
  profile: "Profile",
  "profile-coaching": "Profile coaching",
  "profile-interview": "Profile interview",
  "resume-import": "Resume import",
};

const isRead = (name: string) => [...FILE_READ, ...CV_READ, ...PROFILE_READ, ...JOB, ...TEMPLATE_READ].includes(name);

/** Labels for tools that came without their own message: [running, done]. */
const FALLBACK_LABELS: Record<string, [string, string]> = {
  get_template_by_id: ["Reading the template details", "Read the template details"],
  list_user_cvs: ["Looking up your CVs", "Looked up your CVs"],
  get_cv_by_id: ["Reading the CV", "Read the CV"],
  get_user_profile: ["Reading your profile", "Read your profile"],
  get_job: ["Reading the job", "Read the job"],
  analyze_job: ["Analyzing the job", "Analyzed the job"],
  search_profile_for_job: ["Finding your most relevant work", "Found your most relevant work"],
};

const GROUP_TITLES: Record<Area, [string, string]> = {
  "template-write": ["Writing template files", "Wrote {n} template files"],
  "template-read": ["Checking the template", "Checked {n} template files"],
  "cv-write": ["Updating the CV", "Made {n} changes to the CV"],
  "cv-read": ["Checking your CVs", "Checked your CVs"],
  "profile-read": ["Reading your profile", "Read your profile"],
  "profile-write": ["Updating your profile", "Made {n} changes to your profile"],
  job: ["Reading the jobs", "Read and analyzed the jobs"],
  files: ["Working on files", "Worked on {n} files"],
  reads: ["Looking things up", "Looked up {n} things"],
  other: ["Working", "{n} steps"],
};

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

const toolCallId = (message: ChatMessage) => String(message.metadata?.tool_call_id || message.id);

const inputOf = (toolCall: ChatMessage): Record<string, unknown> => {
  const input = toolCall.metadata?.tool_input;
  return input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
};

/** The text of a message's content, or the JSON of a content that is not text. */
const contentText = (message: ChatMessage) => (typeof message.content === "string" ? message.content : JSON.stringify(message.content));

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

/** "Adding your Curri project" -> "Added your Curri project". */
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

/** A template file in words: "Experience section", "Global styles", "Preview page 2". */
function templateTarget(path: string): string | null {
  const rel = path.replace(/^\/templates\/[^/]+\/?/, "");
  if (rel === "" || rel === "sections" || rel === "sections/") return null;
  if (rel === "variables.json") return "Style variables";
  if (rel === "layout.hbs") return "Layout";
  if (rel === "styles.css") return "Global styles";
  const preview = /^preview(?:-(\d+))?\.png$/.exec(rel);
  if (preview) return `Preview page ${preview[1] ?? 1}`;
  const section = /^sections\/(\w+)\.(hbs|css)$/.exec(rel);
  if (section) return `${capitalize(words(section[1]))} ${section[2] === "css" ? "styles" : "section"}`;
  return rel;
}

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
const FAILED_VERBS: Record<string, string> = {
  list: "fetch", get: "load", add: "add", create: "create", update: "update", delete: "delete", remove: "remove", upsert: "update",
  set: "set", generate: "generate", finalize: "finalize", analyze: "analyze", search: "search",
};

const FILE_FAILED: Record<string, string> = {
  read_file: "Failed to read", write_file: "Failed to write", edit_file: "Failed to edit", ls: "Failed to list", glob: "Failed to list", grep: "Failed to search",
};

/** "Failed to update Experience": the tool's verb and object in words, as the chat said it before. */
function failedLabel(name: string, running: string): string {
  const [verb, ...rest] = name.split("_");
  while (rest.length > 1 && ["tool", "item"].includes(rest[rest.length - 1])) rest.pop();
  const base = FAILED_VERBS[verb];
  if (!base || rest.length === 0 || ["tool", "item"].includes(rest[0])) return `${running} (failed)`;
  return `Failed to ${base} ${rest.map(capitalize).join(" ")}`;
}

/** The step's label in its state: its own message, else one made from the file it works on. */
function labelOf(name: string, input: Record<string, unknown>, own: string | undefined, state: StepState, failedMsg?: string): string {
  if (state === "failed") {
    if (failedMsg) return failedMsg;
    const file = FILE_FAILED[name];
    if (file) {
      const path = pathOf(input);
      const target = path.startsWith("/templates/") ? templateTarget(path) : null;
      if (target?.startsWith("Preview")) return `Failed to check ${lowerFirst(target)}`;
      return `${file} ${target ? `the ${lowerFirst(target)}` : path.includes("/sections") ? "the section files" : "the template files"}`;
    }
    return failedLabel(name, labelOf(name, input, own, "running"));
  }
  if (state === "stopped") return `${labelOf(name, input, own, "running")} (stopped)`;
  // Past tense once done; a running or rejected step keeps saying what it was doing.
  const running = state !== "done";
  if (own) {
    const clean = own.trim().replace(/\s*(\.\.\.|…)$/, "");
    return state === "done" ? pastTense(clean) : clean;
  }
  const path = pathOf(input);
  const target = path.startsWith("/templates/") ? templateTarget(path) : null;
  const thing = target ? `the ${lowerFirst(target)}` : null;
  const forms: Record<string, [string, string]> = {
    read_file: ["Reading", "Read"],
    write_file: ["Writing", "Wrote"],
    edit_file: ["Editing", "Edited"],
    ls: ["Listing", "Listed"],
    glob: ["Listing", "Listed"],
    grep: ["Searching", "Searched"],
  };
  if (target?.startsWith("Preview")) return `${running ? "Checking" : "Checked"} ${lowerFirst(target)}`;
  if (forms[name]) {
    const [now, done] = forms[name];
    const what = thing ?? (path.includes("/sections") ? "the section files" : "the template files");
    return `${running ? now : done} ${what}`;
  }
  if (name === "task") return running ? "Working on it" : "Worked on it";
  if (FALLBACK_LABELS[name]) return FALLBACK_LABELS[name][running ? 0 : 1];
  return capitalize(words(name));
}

function groupTitle(area: Area, steps: Step[], state: StepState): string {
  const [running, done] = GROUP_TITLES[area];
  if (state === "running") return `${running} · ${steps.filter((s) => s.state !== "running").length} of ${steps.length}`;
  return done.replace("{n}", String(steps.length));
}

function combinedState(states: StepState[]): StepState {
  if (states.includes("running")) return "running";
  if (states.includes("stopped")) return "stopped";
  if (states.every((s) => s === "failed")) return "failed";
  return "done";
}

/** Reads of any kind merge with each other; changes merge with changes to the same kind of thing. */
const kindOf = (step: Step): Area => (isRead(step.name) ? "reads" : step.area);

// ---------------------------------------------------------------- turn building

/**
 * What a call row becomes: the plan's own call and a listing under /skills
 * show nothing, a skill read joins the skills line, any other call is a step.
 */
function callKindOf(call: ChatMessage): "plan" | "listing" | "skill" | "step" {
  const name = toolNameOf(call);
  if (PLAN_TOOLS.includes(name)) return "plan";
  if (str(call.metadata?.skill)) return "skill";
  // A listing under /skills carries no skill name: it shows nothing.
  if (FILE_READ.includes(name) && pathOf(inputOf(call)).startsWith("/skills")) return "listing";
  return "step";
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

interface Row {
  /** The message's place in the turn. */
  index: number;
  kind: "thinking" | "text" | "call";
  message: ChatMessage;
  /** The `task` call this row belongs to, when a started Curri made it. */
  parent?: string;
  text?: string;
  seconds?: number | null;
  /** A call Curri is still writing: not saved yet. */
  live?: boolean;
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
  /** Curri still works on this turn: its calls without a result are running, not stopped. */
  running: boolean;
  /** The thinking text streaming in for the model call in progress. */
  liveReasoning: string;
  /** The tool calls Curri is writing, not saved yet. */
  liveCalls: ChatMessage[];
  /** The turn's number among the user's messages (1 for the first), for the Stopped note. */
  stopped: boolean;
  turnIndex: number;
}

function buildTurn(segment: ChatMessage[], results: Map<string, ChatMessage>, { running, liveReasoning, liveCalls, stopped, turnIndex }: TurnOptions): Turn {
  const user = segment[0].role === "USER" ? segment[0] : null;
  const events: TurnEvent[] = [];
  const rows: Row[] = [];
  let contextEvent: unknown = null;
  let seenContent = false;

  segment.forEach((message, index) => {
    if (message === user || isLegacyOrchestrationMessage(message)) return;
    const meta = message.metadata ?? {};
    if (meta.contextChangeEvent === true && meta.context && contextEvent === null) {
      contextEvent = meta.context;
      if (message.role === "SYSTEM") return;
    }
    const parent = str(meta.parent_tool_call_id);

    // Thinking rides on the first row its model call produced.
    const reasoning = str(meta.reasoning);
    if (reasoning && (message.role === "AGENT" || isToolCallMessage(message) || isToolResultMessage(message))) {
      const seconds = typeof meta.reasoning_seconds === "number" ? meta.reasoning_seconds : null;
      rows.push({ index, kind: "thinking", message, parent, text: reasoning, seconds });
    }

    if (isToolCallMessage(message)) {
      seenContent = true;
      rows.push({ index, kind: "call", message, parent });
    } else if (isToolResultMessage(message) || message.role === "USER") {
      // A result shows with its call.
    } else if (message.role === "AGENT") {
      const body = contentText(message);
      if (body.trim() === "") return;
      seenContent = true;
      rows.push({ index, kind: "text", message, parent, text: body });
    } else if (message.role === "ERROR") {
      events.push({ kind: "error", key: `error-${index}`, message, before: !seenContent });
    } else if (message.role === "SYSTEM" && message.agent_type === "summarizer") {
      events.push({ kind: "summary", key: `summary-${index}`, message, state: summaryState(message), before: !seenContent });
    } else if (message.role === "SYSTEM" && DIVIDER_TYPES.includes(String(meta.type)) && str(message.content)) {
      events.push({ kind: "divider", key: `divider-${index}`, text: String(message.content), before: !seenContent });
    }
  });

  // Calls Curri is still writing show as running steps after the saved rows, until their saved rows arrive.
  // A call announced at its start, with no input yet, is no row: its area and kind are not known, so it would show
  // as its own step and merge into its group once the input completes, and the items would jump. It only sets the activity.
  let starting: ChatMessage | undefined;
  if (running) {
    const saved = new Set(rows.filter((row) => row.kind === "call").map((row) => toolCallId(row.message)));
    const unsaved = liveCalls.filter((message) => !saved.has(toolCallId(message)));
    const latest = unsaved[unsaved.length - 1];
    if (latest?.metadata?.input_complete === false) starting = latest;
    for (const message of unsaved) {
      if (message.metadata?.input_complete === false) continue;
      rows.push({ index: segment.length + rows.length, kind: "call", message, parent: str(message.metadata?.parent_tool_call_id), live: true });
    }
  }

  // Rows of a started Curri go into its lane, unless its task call is not in view.
  const taskIds = new Set(rows.filter((r) => r.kind === "call" && toolNameOf(r.message) === "task").map((r) => toolCallId(r.message)));
  const inLane = (row: Row) => row.parent !== undefined && taskIds.has(row.parent);
  const own = rows.filter((row) => !inLane(row));

  // The text after Curri's last call is the answer (or still streaming); earlier text is narration.
  // Calls that show nothing (the plan's, skill reads) do not end the answer once the turn is over:
  // "Here is your CV" followed by a write_todo that ticks the last todo is still the answer.
  const textAfter = (index: number) => own.some((row) => row.kind === "text" && row.index > index);
  let lastCall = -1;
  for (const row of own) {
    if (row.kind !== "call") continue;
    if (running || callKindOf(row.message) === "step" || textAfter(row.index)) lastCall = row.index;
  }
  const trailing = own.filter((row) => row.kind === "text" && row.index > lastCall);
  const trailingText = trailing.map((row) => row.text!).join("\n\n");
  const workRows = own.filter((row) => !trailing.includes(row));

  const stats = { steps: 0 };
  const open: OpenCall[] = [];

  // A call's item is keyed by its tool call id, so the saved row takes over from the live one without a new element.
  const keys = new Set<string>();
  const keyOf = (row: Row): string => {
    const id = row.kind === "call" ? str(row.message.metadata?.tool_call_id) : undefined;
    const key = id && !keys.has(`call-${id}`) ? `call-${id}` : `r${row.index}`;
    keys.add(key);
    return key;
  };

  const stepOf = (row: Row, result: ChatMessage | undefined, runs: boolean): Step => {
    const call = row.message;
    const name = toolNameOf(call);
    const input = inputOf(call);
    const path = pathOf(input);
    const state: StepState = result ? resultState(result) : runs ? "running" : "stopped";
    const images = result?.metadata?.images;
    const target = path.startsWith("/templates/") ? templateTarget(path) : null;
    const own = str(call.metadata?.user_facing_msg);
    // A failed step says what went wrong in the result's own words, when it has them.
    const output = result?.metadata?.tool_output;
    const failedMsg = output && typeof output === "object" ? str((output as Record<string, unknown>).user_facing_msg) : undefined;
    if (state === "running") open.push({ name, input, own });
    return {
      id: toolCallId(call),
      name,
      area: areaOf(name, input),
      label: labelOf(name, input, own, state, failedMsg),
      state,
      target,
      input,
      output: outputOf(result),
      images: Array.isArray(images) ? images.filter((src): src is string => typeof src === "string") : [],
      order: row.index,
      templateId: templateIdOf(path),
      cvId: str(result?.metadata?.cv_id) ?? null,
    };
  };

  /** The items of one run's rows, with consecutive steps of one kind merged. `runs`: its tool calls may still get a result. */
  const buildItems = (scope: Row[], runs: boolean, items: WorkItem[] = []): WorkItem[] => {
    for (const row of scope) {
      const key = keyOf(row);
      const last = items[items.length - 1];
      if (row.kind === "thinking") {
        items.push({ type: "thinking", key: `think-${row.index}`, text: row.text!, seconds: row.seconds ?? null, live: false });
        continue;
      }
      if (row.kind === "text") {
        items.push({ type: "narration", key, text: row.text! });
        continue;
      }

      const call = row.message;
      const name = toolNameOf(call);
      const kind = callKindOf(call);
      if (kind === "plan" || kind === "listing") continue;
      if (kind === "skill") {
        const skill = str(call.metadata?.skill)!;
        const label = SKILL_NAMES[skill] ?? capitalize(words(skill));
        if (last?.type === "skills") {
          if (!last.names.includes(label)) last.names.push(label);
        } else {
          items.push({ type: "skills", key, names: [label] });
        }
        continue;
      }

      stats.steps++;
      const result = results.get(toolCallId(call));

      if (name === "task") {
        const id = toolCallId(call);
        const brief = str(inputOf(call).description) ?? "";
        const before = stats.steps;
        const laneRuns = runs && !result;
        const children = buildItems(rows.filter((r) => r.parent === id), laneRuns);
        const state: StepState = result ? resultState(result) : runs ? "running" : "stopped";
        if (state === "running") open.push({ name, input: inputOf(call), own: undefined });
        const report = typeof result?.metadata?.tool_output === "string" ? outputOf(result) : null;
        items.push({
          type: "lane",
          key,
          title: brief.split("\n").map((line) => line.trim()).find((line) => line !== "") ?? "Started Curri",
          brief,
          state,
          items: children,
          steps: stats.steps - before,
          report,
        });
        continue;
      }

      const step = stepOf(row, result, runs);
      if (step.target?.startsWith("Preview") || step.images.length > 0) {
        if (last?.type === "preview" && last.state !== "running") {
          last.pages.push(...step.images);
          last.state = step.state;
        } else {
          items.push({ type: "preview", key, state: step.state, pages: [...step.images], label: step.label, templateId: step.templateId });
        }
      } else if (last?.type === "group" && last.area === kindOf(step)) {
        last.steps.push(step);
      } else if (last?.type === "step" && kindOf(last.step) === kindOf(step) && step.area !== "other") {
        items[items.length - 1] = { type: "group", key: last.key, area: kindOf(step), title: "", state: "done", steps: [last.step, step], issues: 0, fixed: 0 };
      } else {
        items.push({ type: "step", key, step });
      }
    }

    // Titles and issues once every step is in: a rejected write followed by a good one to the same file counts as fixed.
    for (const item of items) {
      if (item.type !== "group") continue;
      item.state = combinedState(item.steps.map((s) => s.state));
      item.title = groupTitle(item.area, item.steps, item.state);
      const bad = item.steps.filter((s) => s.state === "failed" || s.state === "rejected");
      item.issues = bad.length;
      item.fixed = bad.filter((b) => item.steps.some((s) => s.order > b.order && s.state === "done" && s.target && s.target === b.target)).length;
    }
    return items;
  };

  const items = buildItems(workRows.filter((row) => !row.live), running);
  const lastRow = rows[rows.length - 1];
  // Reasoning and text of one model call stream together: once the answer streams or its calls are written, the thinking is no longer live.
  const writing = running && ((lastRow?.kind === "text" && lastRow.message.id === STREAMING_MESSAGE_ID) || lastRow?.live === true || starting !== undefined);
  const livePending = running && liveReasoning.trim() !== "";
  if (livePending) items.push({ type: "thinking", key: "live-thinking", text: liveReasoning, seconds: null, live: !writing });
  buildItems(workRows.filter((row) => row.live), running, items);

  // What Curri does now.
  let activity = "Working";
  if (running) {
    const leaves = open.filter((call) => call.name !== "task");
    if (starting) activity = labelOf(toolNameOf(starting), inputOf(starting), str(starting.metadata?.user_facing_msg), "running");
    else if ((livePending && !writing) || lastRow?.kind === "thinking") activity = "Thinking";
    else if (lastRow?.kind === "text") activity = "Writing";
    else if (lastRow && str(lastRow.message.metadata?.skill)) activity = "Reading the rules";
    else if (leaves.length === 1) activity = labelOf(leaves[0].name, leaves[0].input, leaves[0].own, "running");
    else if (leaves.length > 1) {
      const kinds = new Set(leaves.map((call) => (isRead(call.name) ? "reads" : areaOf(call.name, call.input))));
      activity = kinds.size === 1 ? `${GROUP_TITLES[[...kinds][0]][0]} · ${leaves.length} at once` : `Working on ${leaves.length} steps`;
    } else if (open.length > 0) activity = "Working on it";
  }

  const carried = user?.metadata?.contextItems;
  const sentContext = Array.isArray(carried) ? contextItemsFrom({ items: carried }) : contextItemsFrom(contextEvent);
  if (stopped) events.push({ kind: "stopped", key: `stopped-${turnIndex}`, text: STOPPED_NOTE_TEXT, before: false });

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
    items,
    results: resultsOf(items, sentContext),
    answer: !running && trailingText.trim() !== "" ? trailingText : null,
    answerAt: trailing.length > 0 ? trailing[trailing.length - 1].message.timestamp || null : null,
    liveText: running && trailingText.trim() !== "" ? trailingText : null,
    events,
    // A failed write left the plan as it was: it does not move the plan here.
    writesPlan: rows.some((row) => {
      if (row.kind !== "call" || toolNameOf(row.message) !== PLAN_TOOL) return false;
      const result = results.get(toolCallId(row.message));
      return !result || resultState(result) === "done";
    }),
  };
}

// ---------------------------------------------------------------- results

/** One card per thing the turn changed: templates (by id), CVs (by id), the profile. */
function resultsOf(items: WorkItem[], sentContext: ChatContextItem[]): ResultCard[] {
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

  const templateName = sentContext.find((item) => item.type === "template")?.label ?? "Your template";
  const lastPage = previews.flatMap((p) => p.pages).at(-1) ?? null;
  for (const [id, list] of byId(done.filter((s) => s.area === "template-write"), (s) => s.templateId)) {
    cards.push({ kind: "template", key: `template-${id}`, id, title: templateName, href: `/dashboard/cv-templates/${id}`, changes: list.map((s) => s.label), image: lastPage });
  }
  for (const [id, list] of byId(done.filter((s) => s.area === "cv-write"), (s) => s.cvId)) {
    cards.push({ kind: "cv", key: `cv-${id}`, id, title: "Your CV", href: `/dashboard/my-cvs/${id}`, changes: list.map((s) => s.label), image: null });
  }
  const profile = done.filter((s) => s.area === "profile-write");
  if (profile.length > 0) {
    cards.push({ kind: "profile", key: "profile", id: null, title: "Your profile", href: "/dashboard/profile", changes: profile.map((s) => s.label), image: null });
  }
  return cards;
}

// ---------------------------------------------------------------- the conversation

export interface BuildTurnsOptions {
  /** Curri still works on the last turn: its calls without a result are running, not stopped. */
  lastTurnRunning?: boolean;
  /** The turns the user stopped, by their user message's number (1 for the first): each closes with the Stopped note. */
  stoppedTurns?: number[];
  /** The thinking text streaming in for the model call in progress (the last turn, while it runs). */
  liveReasoning?: string;
  /** The tool calls Curri is writing, not saved yet: running steps of the last turn, while it runs. */
  liveCalls?: ChatMessage[];
}

/**
 * The turns of a conversation. Tool calls pair with their results by
 * `tool_call_id` across all messages; the legacy routing and specialist rows
 * of old chats stay out of the turns.
 */
export function buildTurns(
  messages: ChatMessage[],
  { lastTurnRunning = true, stoppedTurns = [], liveReasoning = "", liveCalls = [] }: BuildTurnsOptions = {}
): Turn[] {
  const results = resultsByCallId(messages);
  const all = segments(messages);
  let userCount = 0;
  return all.map((segment, turnIndex) => {
    if (segment[0].role === "USER") userCount++;
    const isLast = turnIndex === all.length - 1;
    return buildTurn(segment, results, {
      running: lastTurnRunning && isLast,
      liveReasoning: isLast ? liveReasoning : "",
      liveCalls: isLast ? liveCalls : [],
      stopped: segment[0].role === "USER" && stoppedTurns.includes(userCount),
      turnIndex,
    });
  });
}

/** What Curri does now in the conversation's last turn: the work line's text and the top bar's. */
export function runActivity(messages: ChatMessage[], liveReasoning = ""): string {
  const last = segments(messages).at(-1);
  if (!last) return "Working";
  return buildTurn(last, resultsByCallId(messages), { running: true, liveReasoning, liveCalls: [], stopped: false, turnIndex: 0 }).activity;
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
