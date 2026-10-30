import { tailorCvMessage } from "@/lib/chat/cvAgentMessages";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney } from "@/lib/pricing";
import { keysOf, type SampleJob } from "./heroData";

/*
 * The home page's sample session: a recorded run of Curri writing Maya
 * Patel's CV for one of the hero's three sample jobs, played back by
 * `LiveSample`. Static data: no network and no AI calls.
 *
 * - The chat's first message is the one Tailor sends (`tailorCvMessage`).
 * - Curri lists a three step plan and works through it. Each step's cost is
 *   a share of what a CV costs with the cheaper model: an estimate.
 * - The CV starts as skeleton sections. Curri writes them one by one, each
 *   fading in, then marks the posting's keywords in it. Nothing comes back as
 *   a tracked change: a new CV has nothing to compare with.
 */

/** The parts of Maya's CV that stay the same for every job. */
export const SAMPLE_CV = {
  name: "Maya Patel",
  contact: "Brooklyn, NY · mayapatel.dev · github.com/mayapatel",
  /** Her current role; its bullets are the ones Curri writes for the job. */
  role: { title: "Junior Frontend Developer", company: "Digital Studio Co", dates: "Aug 2023 to now" },
  internship: {
    title: "Frontend Development Intern",
    company: "TechStart Bootcamp",
    dates: "Mar to Jul 2023",
    bullet: "Built 8 portfolio projects, including an e-commerce site and a task manager",
  },
  education: [
    { degree: "BA, Graphic Design", school: "New York University", dates: "2018 to 2022" },
    { degree: "Certificate, Full Stack Web Development", school: "TechStart", dates: "2023" },
  ],
};

/** The plan Curri lists in the chat. */
export const PLAN_STEPS = ["Read the posting", "Match your profile", "Write the CV"];

/** The model the costs are estimated with. */
export const SAMPLE_MODEL = MODEL_PRICES.glm.label;

/** How a CV's price splits across the plan's steps. */
const STEP_SHARES = [8, 14, 24];

const cvCents = Math.round(MODEL_PRICES.glm.cv * 100);
const shareTotal = STEP_SHARES.reduce((sum, share) => sum + share, 0);
const leadingCents = STEP_SHARES.slice(0, -1).map((share) => Math.round((cvCents * share) / shareTotal));

/** Each plan step's estimated cost in dollars; together they make one CV with the cheaper model. */
export const STEP_COSTS = [...leadingCents, cvCents - leadingCents.reduce((sum, cents) => sum + cents, 0)].map(
  (cents) => cents / 100
);

/** The CV's parts in the order Curri writes them: the title, then each section. */
export const CV_PARTS = ["title", "summary", "experience", "skills", "education"] as const;

export type StepState = "wait" | "run" | "done";

/** One moment of the session. */
export interface SampleFrame {
  /** Chat messages shown: the request, Curri's reply, the plan, then the closing note. */
  messages: number;
  /** Words shown of the last message while Curri types it; null once it is whole. */
  words: number | null;
  /** Each of `PLAN_STEPS`' state. */
  steps: StepState[];
  /** CV parts written, from the start of `CV_PARTS`; the rest are skeletons. */
  written: number;
  /** Keyword marks swept in, in page order. */
  marked: number;
}

export interface SessionStep {
  /** Wait before this step, in ms of playing time. */
  delay: number;
  patch: Partial<SampleFrame>;
}

export const FIRST_FRAME: SampleFrame = {
  messages: 0,
  words: null,
  steps: ["wait", "wait", "wait"],
  written: 0,
  marked: 0,
};

const REPLY = "I'll read the posting, match it to your profile, then write the CV.";

/** The session's chat messages for `job`. */
export const messagesFor = (job: SampleJob) => ({
  request: tailorCvMessage(job.title, job.company),
  reply: REPLY,
  note: job.note,
});

/** What each plan step reports once done; the last names the template the CV is in. */
export const stepMeta = (job: SampleJob, template: string) => [
  `${job.requirements.length} requirements`,
  `${job.total} of ${job.total} matched`,
  `${template} template`,
];

/** The sign-up credit left after the steps done so far. */
export const balanceAfter = (steps: StepState[]) =>
  (Math.round(SIGNUP_CREDIT * 100) -
    steps.reduce((cents, state, index) => cents + (state === "done" ? Math.round(STEP_COSTS[index] * 100) : 0), 0)) /
  100;

const WORD_MS = 32;

/** Curri typing `text` a word at a time, starting `delay` ms in with `first` applied. */
const typing = (delay: number, first: Partial<SampleFrame>, text: string): SessionStep[] => {
  const count = text.split(" ").length;
  return Array.from({ length: count }, (_, index) => ({
    delay: index === 0 ? delay : WORD_MS,
    patch: { ...(index === 0 ? first : {}), words: index === count - 1 ? null : index + 1 },
  }));
};

/** The recorded session for `job`, step by step. */
export function sessionFor(job: SampleJob): SessionStep[] {
  const { reply, note } = messagesFor(job);
  const session: SessionStep[] = [
    { delay: 500, patch: { messages: 1 } },
    ...typing(700, { messages: 2 }, reply),
    { delay: 300, patch: { messages: 3, steps: ["run", "wait", "wait"] } },
    // Reading the posting gives the CV its title.
    { delay: 1300, patch: { steps: ["done", "run", "wait"], written: 1 } },
  ];
  // Then each section, its keywords marked one after another once it is in.
  const sectionMarks = [keysOf(job.cv.summary).length, job.cv.bullets.flatMap(keysOf).length, 0, 0];
  let marked = 0;
  sectionMarks.forEach((marks, index) => {
    session.push(
      index === 0
        ? { delay: 1400, patch: { steps: ["done", "done", "run"], written: 2 } }
        : { delay: 420, patch: { written: index + 2 } }
    );
    for (let mark = 0; mark < marks; mark += 1) {
      marked += 1;
      session.push({ delay: 150, patch: { marked } });
    }
  });
  session.push({ delay: 420, patch: { steps: ["done", "done", "done"] } });
  session.push(...typing(400, { messages: 4 }, note));
  return session;
}

/** The session's end for `job`: what shows before it plays, without JavaScript and under reduced motion. */
export const finalFrame = (job: SampleJob): SampleFrame =>
  sessionFor(job).reduce<SampleFrame>((frame, step) => ({ ...frame, ...step.patch }), FIRST_FRAME);

/** The session in words, for screen readers (the chat is hidden from them). */
export const sampleSummary = (job: SampleJob) =>
  `A recorded session with sample data. Maya Patel asks Curri to tailor her CV for the ${job.title} role at ` +
  `${job.company}. Curri reads the posting's ${job.requirements.length} requirements, matches them to her profile, ` +
  `then writes the CV section by section and marks the ${job.total} keywords it covers. It ends with: "${job.note}" ` +
  `Estimated cost: ${formatMoney(MODEL_PRICES.glm.cv)} with ${SAMPLE_MODEL}. Once it finishes, every line of the CV can be edited.`;
