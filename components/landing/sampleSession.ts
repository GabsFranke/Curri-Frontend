import type { RequirementStatus } from "@/components/ui/RequirementChip";
import { getMatchTier } from "@/components/ui/MatchRing";
import type { TodoItem } from "@/hooks/useTodoState";
import { tailorCvMessage } from "@/lib/chat/cvAgentMessages";
import { MODEL_PRICES, formatMoney } from "@/lib/pricing";
import { BASE_CV, SAMPLE_JOBS, toSegments } from "./heroData";

/*
 * The home page's sample session: a recorded run of Curri tailoring Maya
 * Patel's CV for the Bloom Health Tech posting (the hero's first sample job),
 * played back by `LiveSample`. Static data: no network and no AI calls.
 *
 * Each step is one the app takes, named the way the app shows it:
 * - Score job scores the posting against the profile (the New CV page's
 *   scoring message, the match ring, the requirement chips).
 * - The chat's first message is the one Tailor sends (`tailorCvMessage`).
 * - The steps are the application coordinator's three (analyze the job,
 *   tailor the content, update the CV), shown in the chat's task list.
 * - The context labels are the ones the chat gives a job analysis and
 *   tailored content.
 * - Curri's edits to the CV come back as tracked changes, each accepted or
 *   undone on its own.
 */

const BLOOM = SAMPLE_JOBS[0];

/** A sample string without its keyword marks. */
const plain = (source: string) =>
  toSegments(source)
    .map((segment) => segment.text)
    .join("");

export const SAMPLE_JOB = { title: BLOOM.title, company: BLOOM.company, meta: BLOOM.meta };

/** The posting's score against Maya's profile. */
export const SAMPLE_SCORE = 78;

/** How Maya's profile meets each of the posting's requirements, in the posting's order. */
const REQUIREMENT_STATUS: RequirementStatus[] = ["met", "met", "met", "partial", "met"];

export const SAMPLE_REQUIREMENTS = BLOOM.requirements.map((requirement, index) => ({
  label: plain(requirement),
  status: REQUIREMENT_STATUS[index],
}));

/** Maya's CV as it stands before Curri tailors it (the hero's base CV). */
export const SAMPLE_CV = {
  name: "Maya Patel",
  title: BASE_CV.title,
  contact: "Brooklyn, NY · mayapatel.dev",
  company: "Digital Studio Co",
  dates: "Aug 2023 to now",
  bullets: BASE_CV.bullets,
  skills: BASE_CV.skills,
  education: { degree: "BA, Graphic Design", school: "New York University", dates: "2018 to 2022" },
};

/** One field Curri rewrote, at its path in the CV's content (as the CV workspace names it). */
export interface SampleChange {
  path: string;
  before: string;
  after: string;
}

/** Curri's edits, in the order they sit on the page: the summary, then the second and third bullets. */
export const SAMPLE_CHANGES: SampleChange[] = [
  { path: "summary", before: BASE_CV.summary, after: plain(BLOOM.cv.summary) },
  { path: "experience.0.highlights.1", before: BASE_CV.bullets[1], after: plain(BLOOM.cv.bullets[2]) },
  { path: "experience.0.highlights.2", before: BASE_CV.bullets[2], after: plain(BLOOM.cv.bullets[1]) },
];

/** The tasks Curri lists in the chat, one per specialist it hands the work to. */
export const SAMPLE_STEPS = ["Analyze the job requirements", "Tailor your CV content", "Update your CV"];

/** What the chat's status line says while each step runs. */
const STEP_STATUS = [
  "Analyzing the job requirements...",
  "Tailoring your CV content to match the job requirements...",
  "Updating your CV...",
];

/** What Curri hands from one step to the next, labelled as the chat labels a job analysis and tailored content. */
export const SAMPLE_CONTEXT = [
  { label: `Analysis: ${BLOOM.title}`, messageType: "job_analysis" },
  { label: `Content for ${BLOOM.title}`, messageType: "tailored_content" },
];

/** What tailoring a CV costs with the cheaper model, from the price list: an estimate. */
export const SAMPLE_COST = { amount: formatMoney(MODEL_PRICES.glm.cv), model: MODEL_PRICES.glm.label };

export interface SampleMessage {
  from: "user" | "curri";
  text: string;
  /** Shows the estimated cost under the message. */
  cost?: boolean;
}

export const SAMPLE_MESSAGES: SampleMessage[] = [
  { from: "user", text: tailorCvMessage(BLOOM.title, BLOOM.company) },
  { from: "curri", text: "I'll analyze the job requirements and tailor your CV." },
  {
    from: "curri",
    text: `Your CV is tailored for ${BLOOM.company}. I rewrote the summary and two bullets using facts from your profile, and marked each change for you to accept or undo.`,
    cost: true,
  },
];

/** One moment of the session. */
export interface SampleFrame {
  /** The posting is being scored. */
  scoring: boolean;
  /** The match score shown in the ring; null until the posting is scored. */
  score: number | null;
  /** Chat messages shown, from the start of `SAMPLE_MESSAGES`. */
  messages: number;
  /** Each of `SAMPLE_STEPS`' status; empty before Curri lists them. */
  steps: TodoItem["status"][];
  /** The chat's status line while Curri works; null when it is idle. */
  status: string | null;
  /** Context items handed on, from the start of `SAMPLE_CONTEXT`. */
  context: number;
  /** Changes made to the CV, from the start of `SAMPLE_CHANGES`. */
  changed: number;
  /** Changes accepted, from the start of `SAMPLE_CHANGES`. */
  accepted: number;
  /** Accept is being pressed on the first open change. */
  pressing: boolean;
}

export interface SessionStep {
  /** Wait before this step, in ms of playing time. */
  delay: number;
  patch: Partial<SampleFrame>;
}

export const FIRST_FRAME: SampleFrame = {
  scoring: false,
  score: null,
  messages: 0,
  steps: [],
  status: null,
  context: 0,
  changed: 0,
  accepted: 0,
  pressing: false,
};

/** The ring filling to the score in six steps. */
const SCORE_FILL: SessionStep[] = Array.from({ length: 6 }, (_, index) => ({
  delay: 70,
  patch: { score: Math.round((SAMPLE_SCORE * (index + 1)) / 6) },
}));

/** The recorded session, step by step. */
export const SAMPLE_SESSION: SessionStep[] = [
  { delay: 900, patch: { scoring: true } },
  { delay: 1300, patch: { scoring: false, score: 0 } },
  ...SCORE_FILL,
  { delay: 1100, patch: { messages: 1 } },
  { delay: 800, patch: { messages: 2, steps: ["in_progress", "pending", "pending"], status: STEP_STATUS[0] } },
  { delay: 1600, patch: { steps: ["completed", "in_progress", "pending"], status: STEP_STATUS[1], context: 1 } },
  { delay: 1600, patch: { steps: ["completed", "completed", "in_progress"], status: STEP_STATUS[2], context: 2 } },
  { delay: 900, patch: { changed: 1 } },
  { delay: 600, patch: { changed: 2 } },
  { delay: 600, patch: { changed: 3 } },
  { delay: 700, patch: { steps: ["completed", "completed", "completed"], status: null, messages: 3 } },
  { delay: 1600, patch: { pressing: true } },
  { delay: 450, patch: { pressing: false, accepted: 1 } },
];

/** The session's end: what shows before it plays, without JavaScript and under reduced motion. */
export const LAST_FRAME: SampleFrame = SAMPLE_SESSION.reduce<SampleFrame>(
  (frame, step) => ({ ...frame, ...step.patch }),
  FIRST_FRAME
);

/** The session in words, for screen readers (the playback itself is hidden from them). */
export const SAMPLE_SUMMARY =
  `A recorded session with sample data. Curri scores the ${BLOOM.title} posting at ${BLOOM.company} against ` +
  `Maya Patel's profile: ${SAMPLE_SCORE}, a ${getMatchTier(SAMPLE_SCORE).toLowerCase()} match. Maya asks Curri to ` +
  `tailor her CV. Curri analyzes the job requirements, tailors her CV content and updates the CV, rewriting her ` +
  `summary and two bullets as tracked changes, with the old text struck out and the new text marked. Maya accepts ` +
  `the summary change. Estimated cost: ${SAMPLE_COST.amount} with ${SAMPLE_COST.model}.`;
