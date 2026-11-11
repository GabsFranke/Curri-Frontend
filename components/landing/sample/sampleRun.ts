import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import type { TodoItem } from "@/hooks/useTodoState";
import { tailorCvMessage } from "@/lib/chat/cvAgentMessages";
import { EMPTY_TURN_STREAM, applyTurnEvents, type TurnEventInput, type TurnStream } from "@/lib/chat/turnStream";
import { MODEL_PRICES, formatMoney } from "@/lib/pricing";
import { toSegments } from "../heroData";
import type { SamplePerson } from "../samplePersonas";
import type { PersonaFile } from "./sampleFiles";

/*
 * The home page's sample session as a timeline. A real run of Curri takes about
 * a minute; this one plays in about 16 seconds. Each step appends chat rows
 * (shaped like saved rows), streams thinking or text the way the chat's stream
 * does, and moves the CV and the Job tab. `applyStep` folds the steps into a
 * state the real chat parts draw: `buildTurns` over `rows` with `stream.elements`,
 * and `useTodoState` over `rows` for the plan. Pure: no clock, no network.
 */

/** The CV id the sample's rows carry (the CV is not saved anywhere). */
export const SAMPLE_CV_ID = "sample-cv";

/** What the run costs, in cents, as the rows' last running total. */
export const RUN_COST_CENTS = Math.round(MODEL_PRICES.claude.cv * 100);

const AGENT = "curri";

/** A chat row as the run writes it: the time it arrived is put on it when its step is applied. */
export type SampleRow = Omit<ChatMessage, "timestamp">;

export interface RunStep {
  /** Wait before this step, in ms of playing time. */
  delay: number;
  /** Chat rows that arrive (each also reaches the stream as a `message` event). */
  rows?: SampleRow[];
  /** Stream events after the rows: a thinking or text block starting, growing and ending. */
  events?: TurnEventInput[];
  /** The CV frame to show; null before the CV exists. */
  frame?: number | null;
  /** The Job tab shows its score and the requirement marks. */
  scored?: boolean;
  /** Curri is writing the CV: the page shows its skeleton, reveals lines and marks keywords. */
  writing?: boolean;
  /** The turn is over. */
  done?: boolean;
}

export interface RunState {
  rows: ChatMessage[];
  stream: TurnStream;
  frame: number | null;
  scored: boolean;
  writing: boolean;
  done: boolean;
}

export const START_STATE: RunState = { rows: [], stream: EMPTY_TURN_STREAM, frame: null, scored: false, writing: false, done: false };

/** One step applied to the state at `at` (ms), the time its rows and stream events arrive; the state given is left as it was. */
export function applyStep(state: RunState, step: RunStep, at: number): RunState {
  const rows = (step.rows ?? []).map((row): ChatMessage => ({ ...row, timestamp: new Date(at).toISOString() }));
  const events: TurnEventInput[] = [
    ...rows.map((row): TurnEventInput => ({ id: null, event: "message", data: row, at })),
    ...(step.events ?? []).map((event) => ({ ...event, at })),
  ];
  return {
    rows: rows.length > 0 ? [...state.rows, ...rows] : state.rows,
    stream: events.length > 0 ? applyTurnEvents(state.stream, events) : state.stream,
    frame: step.frame !== undefined ? step.frame : state.frame,
    scored: step.scored ?? state.scored,
    writing: step.writing ?? state.writing,
    done: step.done ?? state.done,
  };
}

/** Where the steps end: the whole run, as shown before it plays and under reduced motion. */
export const finalState = (steps: RunStep[], at: number): RunState => steps.reduce((state, step) => applyStep(state, step, at), START_STATE);

/**
 * The same state `ms` later in the clock: the run was held (paused, out of view), and
 * the running clock of the work line, which counts from when its first element began,
 * must not count the hold.
 */
export const shiftTimes = (state: RunState, ms: number): RunState => ({
  ...state,
  stream: { ...state.stream, elements: state.stream.elements.map((element) => ({ ...element, at: element.at + ms })) },
});

/** The run's playing time in ms. */
export const runMs = (steps: RunStep[]) => steps.reduce((total, step) => total + step.delay, 0);

// ---------------------------------------------------------------- what the posting says

/** A requirement as plain text, its keyword marks taken out. */
export const plainText = (source: string) =>
  toSegments(source)
    .map((segment) => segment.text)
    .join("");

/** The posting's keywords: every marked word of its requirements, once each. */
export function sampleKeywords(person: SamplePerson): string[] {
  const words = person.posting.requirements.flatMap((requirement) =>
    toSegments(requirement.text).flatMap((segment) => (segment.key ? [segment.text] : []))
  );
  return [...new Set(words)];
}

// ---------------------------------------------------------------- the plan

const PLAN_ICONS: Record<TodoItem["status"], string> = { pending: "○", in_progress: "⋯", completed: "✓", cancelled: "✗" };

const planOf = (plan: string[], statuses: TodoItem["status"][]) =>
  plan.map((content, index) => ({ id: String(index + 1), content, status: statuses[index] ?? "pending" }));

/** The text write_todo answers with: the whole list, which `useTodoState` reads back. */
const todoSummary = (verb: string, todos: Array<{ id: string; content: string; status: TodoItem["status"] }>) =>
  `${verb}. Current todo list:\n\n${todos.map((todo) => `${PLAN_ICONS[todo.status]} ${todo.id}: ${todo.content}`).join("\n")}\n\nTotal: ${todos.length} todo(s)`;

// ---------------------------------------------------------------- rows

const SKILLS = [
  { skill: "cv", path: "/skills/cv/SKILL.md" },
  { skill: "cv-tailoring", path: "/skills/cv-tailoring/SKILL.md" },
  { skill: "job-analysis", path: "/skills/job-analysis/SKILL.md" },
];

const SECTIONS: Record<string, string> = {
  update_about_me: "about_me",
  update_summary: "summary",
  add_experience_item: "experience",
  add_education_item: "education",
  add_certification_item: "certifications",
  add_skill_category: "skills",
};

const WRITE_OUTPUTS: Record<string, string> = {
  update_about_me: "About me updated successfully",
  update_summary: "Summary updated successfully",
  add_experience_item: "Experience item added successfully",
  add_education_item: "Education item added successfully",
  add_certification_item: "Certification item added successfully",
  add_skill_category: "Skill category added successfully",
};

/** How the thinking streams in: this many words at a time, this often. */
const THINK_WORDS = 3;
const THINK_MS = 90;
/** The answer streams about 30 ms a word, two words at a time. */
const WORD_MS = 30;
const ANSWER_WORDS = 2;
/** Each CV write's result lands this long after the last. */
const WRITE_GAP_MS = 430;

/** Rows as they are built: without the elapsed time and cost that `stamp` adds from where the step falls in the run. */
type RowDraft = Omit<SampleRow, "elapsed_time" | "credits_used">;
interface StepDraft extends Omit<RunStep, "rows"> {
  rows?: RowDraft[];
}

/**
 * The run for `person`, step by step. Each row carries `elapsed_time` and
 * `credits_used` as running totals that end at the run's cost.
 */
export function buildRun(person: SamplePerson, file: PersonaFile): RunStep[] {
  const { posting } = person;
  const cvName = `${posting.title} at ${posting.company}`;
  const drafts: StepDraft[] = [];
  let calls = 0;
  let rowCount = 0;

  const step = (delay: number, draft: Omit<StepDraft, "delay"> = {}) => drafts.push({ delay, ...draft });
  const newRow = (role: ChatMessage["role"], content: ChatMessage["content"], metadata: ChatMessage["metadata"]): RowDraft => ({
    id: `${person.id}-${rowCount++}`,
    role,
    content,
    agent_type: role === "USER" ? null : AGENT,
    metadata,
  });
  /** A model call: its id, and a tool call row for it and its result. */
  const nextCall = () => `${person.id}-call-${++calls}`;
  const call = (callId: string, tool: string, input: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
    const id = `${callId}-${tool}-${rowCount}`;
    const metadata = { key: id, type: "tool_call", call_id: callId, agentName: AGENT, tool_name: tool, tool_input: input, tool_call_id: id, ...extra };
    return { id, row: newRow("TOOL_CALL", `Using tool: ${tool}`, metadata) };
  };
  const result = (made: { id: string }, callId: string, tool: string, output: string, extra: Record<string, unknown> = {}) =>
    newRow("TOOL_RESULT", output, { key: made.id, type: "tool_result", status: "ok", call_id: callId, agentName: AGENT, tool_name: tool, tool_output: output, tool_call_id: made.id, ...extra });

  /** Thinking streaming in a few words at a time; returns its length in ms. */
  const think = (callId: string, text: string, lead: number) => {
    const key = `${callId}:thinking`;
    const words = text.split(" ");
    step(lead, { events: [{ id: null, event: "block_start", data: { key, callId, kind: "thinking", agent: { name: AGENT, parentToolCallId: null } } }] });
    for (let index = 0; index < words.length; index += THINK_WORDS) {
      const last = index + THINK_WORDS >= words.length;
      const chunk = words.slice(index, index + THINK_WORDS).join(" ");
      const events: TurnEventInput[] = [{ id: null, event: "block_delta", data: { key, text: last ? chunk : `${chunk} ` } }];
      if (last) events.push({ id: null, event: "block_end", data: { key } });
      step(THINK_MS, { events });
    }
    return Math.max(1, Math.round((Math.ceil(words.length / THINK_WORDS) * THINK_MS) / 1000));
  };

  // 1. The user asks.
  step(400, { rows: [newRow("USER", tailorCvMessage(posting.title, posting.company), { attachment: null, attachments: [] })] });

  // 2. Curri reads the three skills it follows.
  const skillCall = nextCall();
  const skills = SKILLS.map(({ skill, path }) => call(skillCall, "read_file", { file_path: path, offset: 0, limit: 1000 }, { skill }));
  step(500, { rows: skills.map((made) => made.row) });
  skills.forEach((made) => step(120, { rows: [result(made, skillCall, "read_file", "")] }));

  // 3. It reads the job and the profile; the analysis scores the Job tab.
  const readCall = nextCall();
  const analyze = call(readCall, "analyze_job", {});
  const profile = call(readCall, "get_user_profile", {});
  const job = call(readCall, "get_job", {});
  step(350, { rows: [analyze.row, profile.row, job.row] });
  step(300, { rows: [result(profile, readCall, "get_user_profile", `Loaded the profile of ${file.name}.`)] });
  step(300, { rows: [result(job, readCall, "get_job", [`${posting.title} at ${posting.company}`, posting.meta, "", ...posting.requirements.map((requirement) => `- ${plainText(requirement.text)}`)].join("\n"))] });
  step(300, { rows: [result(analyze, readCall, "analyze_job", posting.summary)], scored: true });

  // 4. It thinks, plans and creates the CV; the CV appears and Curri starts writing.
  const planCall = nextCall();
  const seconds = think(planCall, person.thinking, 250);
  const created = planOf(person.plan, ["in_progress"]);
  const plan = call(planCall, "write_todo", { operation: "create", todos: created, user_facing_msg: `Planning the ${posting.company} CV` }, {
    user_facing_msg: `Planning the ${posting.company} CV`,
    reasoning: person.thinking,
    reasoning_seconds: seconds,
  });
  const sections = [...new Set(file.writes.map((write) => SECTIONS[write.tool]).filter(Boolean))];
  const create = call(planCall, "create_cv_metadata", { cv_name: cvName, sections_to_include: sections, user_facing_msg: `Setting up your ${posting.company} CV` }, {
    user_facing_msg: `Setting up your ${posting.company} CV`,
  });
  step(250, { rows: [plan.row, create.row] });
  step(450, { rows: [result(create, planCall, "create_cv_metadata", `Created the CV "${cvName}"`, { cv_id: SAMPLE_CV_ID })], frame: 0, writing: true });
  step(150, { rows: [result(plan, planCall, "write_todo", todoSummary("Successfully created todos", created))] });

  // 5. The plan moves on.
  const advanceCall = nextCall();
  const moved = planOf(person.plan, ["completed", "in_progress"]);
  const advance = call(advanceCall, "write_todo", { operation: "update", todos: moved, user_facing_msg: "Updating the plan" }, { user_facing_msg: "Updating the plan" });
  step(500, { rows: [advance.row] });
  step(120, { rows: [result(advance, advanceCall, "write_todo", todoSummary("Successfully updated todos", moved))] });

  // 6. Every write at once, then their results one at a time; each one adds a part to the CV.
  const writeCall = nextCall();
  const writes = file.writes.map((write) =>
    call(writeCall, write.tool, { cvId: SAMPLE_CV_ID, ...write.input }, { user_facing_msg: write.label })
  );
  step(400, { rows: writes.map((made) => made.row) });
  writes.forEach((made, index) =>
    step(WRITE_GAP_MS, {
      rows: [result(made, writeCall, file.writes[index].tool, WRITE_OUTPUTS[file.writes[index].tool] ?? "Done", { cv_id: SAMPLE_CV_ID })],
      frame: index + 1,
    })
  );

  // 7. It checks the CV and marks the plan done; Curri stops writing.
  const checkCall = nextCall();
  const checkSeconds = think(checkCall, person.check, 300);
  const read = call(checkCall, "get_cv_by_id", { cvId: SAMPLE_CV_ID }, { reasoning: person.check, reasoning_seconds: checkSeconds });
  step(150, { rows: [read.row] });
  step(300, { rows: [result(read, checkCall, "get_cv_by_id", `The CV has all ${file.writes.length} parts written.`, { cv_id: SAMPLE_CV_ID })] });
  const finishCall = nextCall();
  const finished = planOf(person.plan, person.plan.map(() => "completed"));
  const finish = call(finishCall, "write_todo", { operation: "update", todos: finished, user_facing_msg: "Marking all CV tasks complete" }, { user_facing_msg: "Marking all CV tasks complete" });
  step(300, { rows: [finish.row] });
  step(100, { rows: [result(finish, finishCall, "write_todo", todoSummary("Successfully updated todos", finished))], writing: false });

  // 8. The answer streams in a word at a time, then lands as Curri's message: the turn is over.
  const answerCall = nextCall();
  const answerKey = `${answerCall}:text`;
  const answerWords = person.answer.match(/\S+\s*/g) ?? [];
  step(300, { events: [{ id: null, event: "block_start", data: { key: answerKey, callId: answerCall, kind: "text", agent: { name: AGENT, parentToolCallId: null } } }] });
  for (let index = 0; index < answerWords.length; index += ANSWER_WORDS) {
    const last = index + ANSWER_WORDS >= answerWords.length;
    const events: TurnEventInput[] = [{ id: null, event: "block_delta", data: { key: answerKey, text: answerWords.slice(index, index + ANSWER_WORDS).join("") } }];
    if (last) events.push({ id: null, event: "block_end", data: { key: answerKey } });
    step(ANSWER_WORDS * WORD_MS, { events });
  }
  step(150, {
    rows: [newRow("AGENT", person.answer, { key: answerKey, type: "agent_response", call_id: answerCall, agentName: AGENT })],
    events: [{ id: null, event: "end", data: null }],
    done: true,
  });

  return stamp(drafts);
}

/** Puts each row's elapsed seconds and cost (a running total ending at the run's cost) on it, from where its step falls. */
function stamp(drafts: StepDraft[]): RunStep[] {
  const total = drafts.reduce((sum, draft) => sum + draft.delay, 0);
  let elapsed = 0;
  return drafts.map(({ rows, ...rest }, index) => {
    elapsed += rest.delay;
    const last = index === drafts.length - 1;
    const stamped = rows?.map((row): SampleRow => {
      if (row.role === "USER") return row;
      const cents = last ? RUN_COST_CENTS : Math.round(((RUN_COST_CENTS * elapsed) / total) * 100) / 100;
      return { ...row, elapsed_time: elapsed / 1000, credits_used: cents };
    });
    return { ...rest, ...(stamped && { rows: stamped }) };
  });
}

// ---------------------------------------------------------------- for screen readers

/** The session in words, for screen readers (the chat is hidden from them). */
export function sampleSummary(person: SamplePerson, templateName?: string): string {
  const { posting } = person;
  const met = posting.requirements.filter((requirement) => requirement.status === "met").length;
  const partial = posting.requirements.filter((requirement) => requirement.status === "partial").length;
  const matches = partial > 0 ? `${met} met and ${partial} partly met` : `${met} met`;
  return (
    `A recorded session with sample data. ${person.name}, ${person.role.toLowerCase()}, asks Curri to tailor their CV for the ${posting.title} role at ${posting.company}. ` +
    `Curri reads the job and the profile and scores the match at ${posting.match}%, with ${matches} of ${posting.requirements.length} requirements. ` +
    `Its plan: ${person.plan.join("; ")}. Then it writes the CV${templateName ? ` in the ${templateName} template` : ""} one part at a time, marking the posting's keywords. ` +
    `Estimated cost: ${formatMoney(MODEL_PRICES.claude.cv)} with ${MODEL_PRICES.claude.label}. ` +
    "Once it finishes, every line of the CV can be edited, and Design shows other templates."
  );
}
