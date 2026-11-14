import { createTranslator } from "next-intl";
import en from "@/messages/en";
import { renderHook } from "@testing-library/react";
import { buildTurns, planSteps, type Turn } from "@/components/dashboard/chat/components/turn/turnModel";
import { workedText } from "@/components/dashboard/chat/components/turn/WorkLine";
import { useTodoState } from "@/hooks/useTodoState";
import { tailorCvMessage } from "@/lib/chat/cvAgentMessages";
import { MODEL_PRICES } from "@/lib/pricing";
import esCommon from "@/messages/es/common.json";
import esMarketing from "@/messages/es/marketing.json";
import { SAMPLE_PEOPLE, samplePeople } from "../samplePersonas";
import type { PersonaFile } from "../sample/sampleFiles";
import {
  RUN_COST_CENTS,
  START_STATE,
  applyStep,
  buildRun,
  finalState,
  plainText,
  runMs,
  shiftTimes,
  sampleKeywords,
  sampleSummary,
  type RunState,
  type SampleRow,
} from "../sample/sampleRun";

const person = SAMPLE_PEOPLE[1];

const file: PersonaFile = {
  persona: person.id,
  name: person.name,
  photo: "data:image/png;base64,AAAA",
  photoToken: "__CURRI_SAMPLE_PHOTO__",
  templates: [{ slug: "rotation", name: "Rotation" }],
  writes: [
    { tool: "update_about_me", label: "Updating your personal details", input: { about_me: {}, user_facing_msg: "Updating your personal details" } },
    { tool: "update_summary", label: "Writing your tailored summary", input: { summary: "x", user_facing_msg: "Writing your tailored summary" } },
    { tool: "add_experience_item", label: "Adding your Bayou City experience", input: { experience_item: {}, user_facing_msg: "Adding your Bayou City experience" } },
    { tool: "add_skill_category", label: "Adding critical care skills", input: { skill_category: {}, user_facing_msg: "Adding critical care skills" } },
  ],
};

const START = Date.UTC(2026, 10, 11, 12, 0, 0);
const steps = buildRun(person, file);

const turnOf = (state: RunState): Turn => buildTurns(state.rows, { lastTurnRunning: !state.done, stream: state.stream.elements })[0];
const todosOf = (state: RunState) => renderHook(() => useTodoState(state.rows)).result.current;

/** The state after the first step that satisfies `stop`. */
function until(stop: (state: RunState) => boolean): RunState {
  let state = START_STATE;
  for (const step of steps) {
    state = applyStep(state, step, START);
    if (stop(state)) return state;
  }
  throw new Error("The run never got there");
}

const resultOf = (state: RunState, tool: string) =>
  state.rows.some((row) => row.role === "TOOL_RESULT" && row.metadata?.tool_name === tool);

const planResults = (state: RunState) =>
  state.rows.filter((row) => row.role === "TOOL_RESULT" && row.metadata?.tool_name === "write_todo").length;

describe("sample run", () => {
  it("plays in about sixteen seconds", () => {
    expect(runMs(steps)).toBeGreaterThan(13000);
    expect(runMs(steps)).toBeLessThan(19000);
  });

  it("ends as one finished turn through the chat's own turn model", () => {
    const state = finalState(steps, START);
    const turn = turnOf(state);

    expect(buildTurns(state.rows, { lastTurnRunning: false })).toHaveLength(1);
    expect(turn.status).toBe("done");
    expect(turn.user?.content).toBe(tailorCvMessage(person.posting.title, person.posting.company));
    expect(turn.blocks.map((block) => block.type)).toEqual(["stretch", "message"]);

    const stretch = turn.blocks[0];
    if (stretch.type !== "stretch") throw new Error("no stretch");
    expect(stretch.items.filter((item) => item.type === "thinking")).toHaveLength(2);
    expect(stretch.items.find((item) => item.type === "skills")).toMatchObject({ names: ["CVs", "Tailoring", "Job analysis"] });
    // analyze_job, get_user_profile, get_job, create_cv_metadata, each write, get_cv_by_id.
    expect(turn.steps).toBe(5 + file.writes.length);
    expect(stretch.writesPlan).toBe(true);

    expect(turn.blocks[1]).toMatchObject({ type: "message", text: person.answer, live: false });
  });

  it("labels each write with its own message", () => {
    const turn = turnOf(finalState(steps, START));
    const labels = turn.blocks
      .flatMap((block) => (block.type === "stretch" ? block.items : []))
      .flatMap((item) => (item.type === "group" ? item.steps : item.type === "step" ? [item.step] : []))
      .map((step) => step.label);
    expect(labels).toEqual(
      expect.arrayContaining([
        `Set up your ${person.posting.company} CV`,
        "Updated your personal details",
        "Wrote your tailored summary",
        "Added critical care skills",
      ])
    );
  });

  it("closes at the run's cost and time, and its result card is the CV", () => {
    const turn = turnOf(finalState(steps, START));

    expect(RUN_COST_CENTS).toBe(Math.round(MODEL_PRICES.claude.cv * 100));
    expect(RUN_COST_CENTS).toBe(50);
    expect(turn.cost).toBe(50);
    const stretch = turn.blocks[0];
    if (stretch.type !== "stretch") throw new Error("no stretch");
    expect(stretch.cost).toBe(50);
    expect(workedText(stretch)).toBe(`Worked ${Math.round(runMs(steps) / 1000)}s · ${5 + file.writes.length} steps · $0.50`);
    expect(turn.results).toHaveLength(1);
    expect(turn.results[0]).toMatchObject({ kind: "cv", id: "sample-cv", changes: expect.arrayContaining(["Wrote your tailored summary"]) });
  });

  it("carries running totals on every row but the user's", () => {
    const rows = finalState(steps, START).rows;
    expect(rows[0].role).toBe("USER");
    let elapsed = 0;
    let cost = 0;
    for (const row of rows.slice(1)) {
      expect(row.elapsed_time).toBeGreaterThanOrEqual(elapsed);
      expect(row.credits_used).toBeGreaterThanOrEqual(cost);
      elapsed = row.elapsed_time ?? 0;
      cost = row.credits_used ?? 0;
    }
    expect(rows.at(-1)).toMatchObject({ role: "AGENT", credits_used: 50 });
    expect(elapsed).toBeCloseTo(runMs(steps) / 1000, 3);
  });

  it("moves the plan through useTodoState and ends with every step completed", () => {
    const status = (state: RunState) => todosOf(state).map((todo) => todo.status);
    const n = person.plan.length;

    expect(todosOf(START_STATE)).toEqual([]);
    expect(status(until((state) => planResults(state) === 1))).toEqual(["in_progress", ...Array(n - 1).fill("pending")]);
    expect(status(until((state) => planResults(state) === 2))).toEqual(["completed", "in_progress", ...Array(n - 2).fill("pending")]);

    const todos = todosOf(finalState(steps, START));
    expect(todos.map((todo) => todo.content)).toEqual(person.plan);
    expect(status(finalState(steps, START))).toEqual(Array(n).fill("completed"));
    expect(planSteps(todos).every((todo) => todo.status === "completed")).toBe(true);
  });

  it("reads the plan back from the call when its result has not landed", () => {
    const state = until((current) => current.rows.some((row) => row.metadata?.tool_name === "write_todo"));
    expect(planResults(state)).toBe(0);
    expect(todosOf(state).map((todo) => todo.status)).toEqual(["in_progress", ...Array(person.plan.length - 1).fill("pending")]);
  });

  it("scores the Job tab when the analysis lands, not before", () => {
    expect(until((state) => resultOf(state, "get_job")).scored).toBe(false);
    expect(until((state) => resultOf(state, "analyze_job")).scored).toBe(true);
  });

  it("creates the CV with the empty frame and writes through to the last one", () => {
    expect(START_STATE.frame).toBeNull();
    expect(until((state) => resultOf(state, "create_cv_metadata")).frame).toBe(0);

    const frames: number[] = [];
    let state = START_STATE;
    for (const step of steps) {
      state = applyStep(state, step, START);
      if (state.frame !== null && frames.at(-1) !== state.frame) frames.push(state.frame);
    }
    expect(frames).toEqual([0, 1, 2, 3, 4]);
    expect(state.frame).toBe(file.writes.length);
  });

  it("sends every write at once, then lands their results one by one", () => {
    const isWrite = (row: SampleRow) => file.writes.some((write) => write.tool === row.metadata?.tool_name);
    const rows = steps.flatMap((step) => step.rows ?? []).filter(isWrite);
    expect(rows.filter((row) => row.role === "TOOL_CALL")).toHaveLength(file.writes.length);
    expect(steps.filter((step) => step.rows?.filter((row) => row.role === "TOOL_CALL").length === file.writes.length)).toHaveLength(1);

    const results = steps.filter((step) => step.rows?.length === 1 && step.rows[0].role === "TOOL_RESULT" && isWrite(step.rows[0]));
    expect(results.map((step) => step.delay)).toEqual(Array(file.writes.length).fill(430));
    expect(results.map((step) => step.frame)).toEqual([1, 2, 3, 4]);
  });

  it("turns writing on with the CV and off when the plan is marked done", () => {
    expect(until((state) => resultOf(state, "create_cv_metadata")).writing).toBe(true);
    expect(until((state) => state.frame === file.writes.length).writing).toBe(true);
    expect(until((state) => planResults(state) === 3).writing).toBe(false);
    expect(finalState(steps, START).writing).toBe(false);
  });

  it("streams thinking in a few words at a time, then the answer a word at a time", () => {
    const thinking = until((state) => state.stream.elements.some((element) => element.kind === "thinking" && element.state === "streaming" && element.text.length > 20));
    const running = turnOf(thinking);
    expect(running.status).toBe("running");
    expect(running.activity).toBe("Thinking");
    expect(person.thinking.startsWith(thinking.stream.elements.at(-1)?.text ?? "?")).toBe(true);

    const answer = until((state) => state.stream.elements.some((element) => element.kind === "text" && element.text.length > 40));
    const message = turnOf(answer).blocks.at(-1);
    expect(message).toMatchObject({ type: "message", live: true });
    expect(person.answer.startsWith((message as { text: string }).text)).toBe(true);
    expect(answer.done).toBe(false);
  });

  it("keeps each streamed thinking in place when its row lands", () => {
    const thinking = finalState(steps, START).stream.elements.filter((element) => element.kind === "thinking");
    expect(thinking.map((element) => element.text)).toEqual([person.thinking, person.check]);
    expect(thinking.every((element) => element.state === "done" && element.seconds !== null)).toBe(true);
  });

  it("is repeatable: the same inputs give the same run", () => {
    expect(buildRun(person, file)).toEqual(steps);
  });

  it("stamps rows with the time their step is applied, and shifts the clock for time the run was held", () => {
    const state = finalState(steps, START);
    expect(new Set(state.rows.map((row) => row.timestamp))).toEqual(new Set([new Date(START).toISOString()]));
    const first = state.stream.elements[0].at;
    expect(first).toBe(START);
    expect(shiftTimes(state, 5000).stream.elements[0].at).toBe(first + 5000);
    expect(shiftTimes(state, 5000).rows).toBe(state.rows);
  });

  it("names the posting's keywords and the session in words", () => {
    expect(sampleKeywords(person)).toEqual(["CCRN", "CVICU", "Charge nurse", "IABP", "Impella", "precept", "ACLS"]);
    expect(plainText("Active {ccrn:CCRN} certification")).toBe("Active CCRN certification");
    const summary = sampleSummary(person, "Rotation", createTranslator({ locale: "en", messages: en, namespace: "marketing" }));
    expect(summary).toContain(person.name);
    expect(summary).toContain("Rotation template");
    expect(summary).toContain("Estimated cost: $0.50 with Claude Sonnet.");
    expect(summary).not.toContain(String.fromCharCode(8212));
  });
});

describe("sample run in another language", () => {
  const spanish = samplePeople("es")[1];
  const spanishRun = buildRun(spanish, file, createTranslator({ locale: "es", messages: { common: esCommon }, namespace: "common" }) as never);
  const rows = finalState(spanishRun, START).rows;

  it("words the user's message, the CV's name and Curri's own rows in the language", () => {
    expect(rows[0].content).toBe(`Adapta mi CV al puesto de ${spanish.posting.title} en ${spanish.posting.company}`);
    const labels = rows.map((row) => row.metadata?.user_facing_msg).filter(Boolean);
    expect(labels).toEqual(expect.arrayContaining([spanish.rows.planning, spanish.rows.setup, spanish.rows.updating, spanish.rows.finishing]));
    const created = rows.find((row) => row.metadata?.tool_name === "create_cv_metadata" && row.role === "TOOL_CALL");
    expect((created?.metadata?.tool_input as { cv_name: string }).cv_name).toBe(spanish.cvName);
    expect(rows.at(-1)?.content).toBe(spanish.answer);
  });

  it("keeps the English run as it was without a translator", () => {
    const english = finalState(buildRun(person, file), START).rows;
    expect(english[0].content).toBe(tailorCvMessage(person.posting.title, person.posting.company));
    expect(english.some((row) => row.metadata?.user_facing_msg === "Marking all CV tasks complete")).toBe(true);
  });

  it("describes the session in words in the language, with the role as written for German", () => {
    const text = sampleSummary(spanish, "Rotation", createTranslator({ locale: "es", messages: { marketing: esMarketing }, namespace: "marketing" }) as never, "es");
    expect(text).toContain(spanish.role.toLowerCase());
    expect(text).toContain(spanish.name);
    const german = samplePeople("de")[1];
    expect(sampleSummary(german, undefined, ((_key: string, values: Record<string, unknown>) => String(values.role)) as never, "de")).toBe(german.role);
  });
});
