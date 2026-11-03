import type { ChatMessage } from "../../../types/chat.types";
import type { TodoItem } from "@/hooks/useTodoState";
import {
  buildTurns,
  type BuildTurnsOptions,
  contextItemsFrom,
  describeContextItems,
  pastTense,
  planAnchorIndex,
  planSteps,
  runActivity,
  toolRunState,
  type Step,
  type WorkItem,
} from "../turnModel";

let seq = 0;
const msg = (role: ChatMessage["role"], content: ChatMessage["content"], extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `m${++seq}`,
  role,
  content,
  timestamp: `2026-10-29T10:00:${String(seq % 60).padStart(2, "0")}Z`,
  agent_type: null,
  metadata: null,
  ...extra,
});
const user = (text: string, metadata: ChatMessage["metadata"] = null) => msg("USER", text, { metadata });
const agent = (text: string, extra: Partial<ChatMessage> = {}) => msg("AGENT", text, extra);
const call = (id: string, name: string, input: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  msg("TOOL_CALL", name, { metadata: { type: "tool_call", tool_call_id: id, tool_name: name, tool_input: input, ...extra } });
const result = (id: string, name: string, output: unknown = "ok", extra: Record<string, unknown> = {}) =>
  msg("TOOL_RESULT", `Result from: ${name}`, { metadata: { type: "tool_result", tool_call_id: id, tool_name: name, tool_output: output, status: "ok", ...extra } });
const todo = (id: string, status: TodoItem["status"], content = `Step ${id}`): TodoItem => ({ id, content, status, owner: null, details: null });

const done = { lastTurnRunning: false };
const turnOf = (messages: ChatMessage[], options: BuildTurnsOptions = done) => buildTurns(messages, options)[0];
const section = (name: string, id = "t1") => ({ file_path: `/templates/${id}/sections/${name}.hbs`, content: "<div/>" });
/** A finished call and its result. */
const finished = (id: string, name: string, input: Record<string, unknown> = {}, callExtra: Record<string, unknown> = {}, resultExtra: Record<string, unknown> = {}) => [
  call(id, name, input, callExtra),
  result(id, name, "ok", resultExtra),
];
const stepsOf = (items: WorkItem[]): Step[] =>
  items.flatMap((item) => (item.type === "step" ? [item.step] : item.type === "group" ? item.steps : []));

describe("steps", () => {
  it("merges reads of any kind into one group", () => {
    const turn = turnOf([
      user("Go"),
      ...finished("a", "get_user_profile"),
      ...finished("b", "list_user_cvs"),
      ...finished("c", "read_file", { file_path: "/notes.md" }),
    ]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "group", title: "Looked up 3 things", state: "done" })]);
    expect(turn.steps).toBe(3);
  });

  it("merges changes to the same kind of thing, and keeps different kinds apart", () => {
    const turn = turnOf([
      user("Go"),
      ...finished("a", "write_file", section("summary")),
      ...finished("b", "write_file", section("experience")),
      ...finished("c", "update_experience_section"),
      ...finished("d", "write_file", section("skills")),
    ]);

    expect(turn.items.map((item) => item.type)).toEqual(["group", "step", "step"]);
    expect(turn.items[0]).toMatchObject({ title: "Wrote 2 template files" });
  });

  it("labels a file step from its path, in past tense once done", () => {
    const messages = [user("Go"), ...finished("a", "write_file", section("experience")), call("b", "edit_file", { file_path: "/templates/t1/styles.css" })];

    const finishedTurn = turnOf(messages);
    expect(stepsOf(finishedTurn.items).map((s) => [s.label, s.state])).toEqual([
      ["Wrote the experience section", "done"],
      ["Editing the global styles (stopped)", "stopped"],
    ]);
    expect(stepsOf(turnOf(messages, { lastTurnRunning: true }).items)[1]).toMatchObject({ label: "Editing the global styles", state: "running" });
  });

  it("labels a step from its own message, in past tense once done", () => {
    const turn = turnOf([user("Go"), ...finished("a", "add_project", {}, { user_facing_msg: "Adding your Curri project..." })]);

    expect(stepsOf(turn.items)[0].label).toBe("Added your Curri project");
    expect(pastTense("Writing the skills section")).toBe("Wrote the skills section");
    expect(pastTense("Updating the title")).toBe("Updated the title");
    expect(pastTense("Reading the job")).toBe("Read the job");
    expect(pastTense("Done already")).toBe("Done already");
  });

  it("does not count the plan's calls", () => {
    const turn = turnOf([user("Go"), ...finished("w", "write_todo"), ...finished("a", "get_job")]);

    expect(turn.steps).toBe(1);
    expect(turn.items).toHaveLength(1);
  });

  it("makes a preview read an item with the pages Curri saw, merging consecutive ones", () => {
    const page = (n: number) => `data:image/jpeg;base64,page${n}`;
    const turn = turnOf([
      user("Go"),
      ...finished("a", "read_file", { file_path: "/templates/t1/preview.png" }, {}, { images: [page(1), page(2)], tool_output: "" }),
      ...finished("b", "read_file", { file_path: "/templates/t1/preview-3.png" }, {}, { images: [page(3)] }),
    ]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "preview", pages: [page(1), page(2), page(3)], templateId: "t1" })]);
  });

  it("counts a rejected write that a later write fixed", () => {
    const turn = turnOf([
      user("Go"),
      call("a", "write_file", section("summary")),
      result("a", "write_file", "Validation failed: no variables", { status: "rejected" }),
      ...finished("b", "write_file", section("summary")),
    ]);

    expect(turn.items[0]).toMatchObject({ type: "group", issues: 1, fixed: 1 });
  });
});

describe("step wording", () => {
  const failedTurn = (name: string, input: Record<string, unknown>, callExtra: Record<string, unknown> = {}, output: unknown = "boom") =>
    stepsOf(turnOf([user("Go"), call("a", name, input, callExtra), result("a", name, output, { status: "error" })]).items)[0];

  it("says Failed to <verb> <object> for a failed step, from the tool name as main did", () => {
    expect(failedTurn("update_experience_item", {}, { user_facing_msg: "Updating your experience" }).label).toBe("Failed to update Experience");
    expect(failedTurn("write_file", section("skills")).label).toBe("Failed to write the skills section");
    expect(failedTurn("get_job", {}).label).toBe("Failed to load Job");
    expect(failedTurn("something_odd", {}, { user_facing_msg: "Doing it" }).label).toBe("Doing it (failed)");
  });

  it("takes a failed step's label from the result's user_facing_msg when it has one", () => {
    expect(failedTurn("update_summary_section", {}, {}, { user_facing_msg: "Could not save the summary", error: "x" }).label).toBe("Could not save the summary");
  });

  it("marks a stopped step stopped, and leaves rejected and running wording alone", () => {
    const messages = [user("Go"), call("a", "get_job", {}, { user_facing_msg: "Reading the job" })];

    expect(stepsOf(turnOf(messages).items)[0].label).toBe("Reading the job (stopped)");
    expect(stepsOf(turnOf(messages, { lastTurnRunning: true }).items)[0].label).toBe("Reading the job");
  });
});

describe("status", () => {
  it("reads a result's metadata.status", () => {
    const turn = turnOf([
      user("Go"),
      call("a", "get_job"),
      result("a", "get_job", "fine", { status: "ok" }),
      call("b", "update_summary_section"),
      result("b", "update_summary_section", "plain text", { status: "error" }),
      call("c", "write_file", section("skills")),
      result("c", "write_file", "plain text", { status: "rejected" }),
    ]);

    expect(stepsOf(turn.items).map((s) => s.state)).toEqual(["done", "failed", "rejected"]);
  });

  it("falls back to the text rule for old rows without a status", () => {
    const old = (id: string, output: unknown) => {
      const row = result(id, "get_job", output);
      delete (row.metadata as Record<string, unknown>).status;
      return row;
    };
    const turn = turnOf([user("Go"), call("a", "get_job"), old("a", "Error: no such job"), call("b", "get_user_profile"), old("b", "4 roles"), call("c", "list_user_cvs"), old("c", { error: "boom" })]);

    expect(stepsOf(turn.items).map((s) => s.state)).toEqual(["failed", "done", "failed"]);
  });

  it("reads a call with no result as running while its turn runs, else stopped", () => {
    const messages = [user("Go"), call("a", "get_job"), user("Again"), call("b", "get_job")];

    const turns = buildTurns(messages, { lastTurnRunning: true });
    expect(turns.map((turn) => stepsOf(turn.items)[0].state)).toEqual(["stopped", "running"]);
    expect(buildTurns(messages, done)[1].status).toBe("done");
    expect(stepsOf(buildTurns(messages, done)[1].items)[0].state).toBe("stopped");
  });

  it("pairs a call with its result even when the result comes in a later turn", () => {
    const turns = buildTurns([user("Go"), call("a", "get_job"), user("And?"), result("a", "get_job")], done);

    expect(stepsOf(turns[0].items)[0].state).toBe("done");
  });
});

describe("text, narration and the answer", () => {
  it("makes text followed by a call narration, and the last text the answer", () => {
    const turn = turnOf([user("Go"), agent("I'll read the job first."), ...finished("a", "get_job"), agent("Here is what I found.")]);

    expect(turn.items.map((item) => item.type)).toEqual(["narration", "step"]);
    expect(turn.items[0]).toMatchObject({ text: "I'll read the job first." });
    expect(turn.answer).toBe("Here is what I found.");
    expect(turn.liveText).toBeNull();
  });

  it("shows the streaming row and trailing text as live text while the turn runs", () => {
    const messages = [user("Go"), ...finished("a", "get_job"), agent("Half of the answ", { id: "streaming-agent-message" })];
    const running = turnOf(messages, { lastTurnRunning: true });

    expect(running.liveText).toBe("Half of the answ");
    expect(running.answer).toBeNull();
    expect(turnOf(messages).answer).toBe("Half of the answ");
  });

  it("moves live text into the work when a call follows it", () => {
    const turn = turnOf([user("Go"), agent("Let me check.", { id: "streaming-agent-message" }), call("a", "get_job")], { lastTurnRunning: true });

    expect(turn.liveText).toBeNull();
    expect(turn.items.map((item) => item.type)).toEqual(["narration", "step"]);
  });

  it("carries no text item for empty content", () => {
    const turn = turnOf([user("Go"), agent("   "), ...finished("a", "get_job"), agent("")]);

    expect(turn.items.map((item) => item.type)).toEqual(["step"]);
    expect(turn.answer).toBeNull();
  });

  it("shows text before the plan call as narration", () => {
    const turn = turnOf([user("Go"), agent("Planning."), ...finished("w", "write_todo"), agent("All set.")]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "narration", text: "Planning." })]);
    expect(turn.answer).toBe("All set.");
  });
});

describe("the answer next to the plan", () => {
  it("shows the text before a closing write_todo as the answer, outside the work", () => {
    const turn = turnOf([user("Go"), ...finished("a", "get_job"), agent("Here is your tailored CV."), ...finished("w", "write_todo")]);

    expect(turn.answer).toBe("Here is your tailored CV.");
    expect(turn.items.map((item) => item.type)).toEqual(["step"]);
  });

  it("does the same for a turn with only the text and the plan call, and for a closing skill read", () => {
    expect(turnOf([user("Go"), agent("Done."), ...finished("w", "write_todo")]).answer).toBe("Done.");
    const skill = finished("s", "read_file", { file_path: "/skills/cv/SKILL.md" }, { skill: "cv" });
    expect(turnOf([user("Go"), ...finished("a", "get_job"), agent("Done."), ...skill]).answer).toBe("Done.");
  });

  it("keeps text that a later text follows as narration, and the time of the answer", () => {
    const turn = turnOf([user("Go"), agent("Planning."), ...finished("w", "write_todo"), agent("All set.", { timestamp: "2026-10-29T10:05:00Z" }), ...finished("w2", "write_todo")]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "narration", text: "Planning." })]);
    expect(turn.answer).toBe("All set.");
    expect(turn.answerAt).toBe("2026-10-29T10:05:00Z");
  });

  it("keeps text before a plan call narration while the turn runs", () => {
    const turn = turnOf([user("Go"), agent("Planning."), call("w", "write_todo")], { lastTurnRunning: true });

    expect(turn.liveText).toBeNull();
    expect(turn.items).toEqual([expect.objectContaining({ type: "narration" })]);
  });
});

describe("thinking", () => {
  it("puts a thinking item before the text row that carries the reasoning", () => {
    const turn = turnOf([user("Go"), agent("On it.", { metadata: { reasoning: "They want a CV.", reasoning_seconds: 6 } }), ...finished("a", "get_job"), agent("Done")]);

    expect(turn.items.map((item) => item.type)).toEqual(["thinking", "narration", "step"]);
    expect(turn.items[0]).toMatchObject({ text: "They want a CV.", seconds: 6, live: false });
  });

  it("puts a thinking item before the tool row that carries the reasoning", () => {
    const turn = turnOf([user("Go"), ...finished("a", "get_job", {}, { reasoning: "Read the job.", reasoning_seconds: 2 })]);

    expect(turn.items.map((item) => item.type)).toEqual(["thinking", "step"]);
  });

  it("keeps the reasoning of an answer text in the work", () => {
    const turn = turnOf([user("Go"), agent("Quick answer", { metadata: { reasoning: "Simple question.", reasoning_seconds: 1 } })]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "thinking" })]);
    expect(turn.answer).toBe("Quick answer");
  });

  it("puts the live reasoning last in the work of the running turn", () => {
    const messages = [user("Go"), ...finished("a", "get_job")];
    const running = turnOf(messages, { lastTurnRunning: true, liveReasoning: "Comparing the job with" });

    expect(running.items.map((item) => item.type)).toEqual(["step", "thinking"]);
    expect(running.items[1]).toMatchObject({ live: true, text: "Comparing the job with" });
    expect(running.activity).toBe("Thinking");
    expect(turnOf(messages, { lastTurnRunning: false, liveReasoning: "Comparing" }).items.map((item) => item.type)).toEqual(["step"]);
  });

  it("stops the live thinking and says Writing once the answer streams", () => {
    const messages = [user("Go"), ...finished("a", "get_job"), agent("Half of the answ", { id: "streaming-agent-message" })];
    const running = turnOf(messages, { lastTurnRunning: true, liveReasoning: "Comparing the job with" });

    expect(running.items[1]).toMatchObject({ type: "thinking", live: false });
    expect(running.activity).toBe("Writing");
    expect(runActivity(messages, "Comparing the job with")).toBe("Writing");
  });
});

describe("calls being written", () => {
  const live = (id: string, name: string, input: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => call(id, name, input, extra);
  const running = (messages: ChatMessage[], liveCalls: ChatMessage[], liveReasoning = "") => turnOf(messages, { lastTurnRunning: true, liveCalls, liveReasoning });

  it("shows a live call as a running step after the live thinking", () => {
    const turn = running([user("Go"), ...finished("a", "get_job")], [live("b", "write_file", section("summary"))], "Planning the summary");

    expect(turn.items.map((item) => item.type)).toEqual(["step", "thinking", "step"]);
    expect(turn.items[1]).toMatchObject({ key: "live-thinking", live: false });
    expect(turn.items[2]).toMatchObject({ type: "step", step: { id: "b", state: "running", label: "Writing the summary section" } });
    expect(turn.steps).toBe(2);
    expect(turn.activity).toBe("Writing the summary section");
  });

  const started = (id: string, name: string) => live(id, name, {}, { input_complete: false });
  const complete = (id: string, name: string, input: Record<string, unknown>) => live(id, name, input, { input_complete: true });

  it("keeps a call announced at its start out of the items, and says what it does in the activity", () => {
    const messages = [user("Go")];

    const before = running(messages, [started("b", "write_file")], "Planning the summary");
    expect(before.items.map((item) => item.type)).toEqual(["thinking"]);
    expect(before.items[0]).toMatchObject({ key: "live-thinking", live: false });
    expect(before.steps).toBe(0);
    expect(before.activity).toBe("Writing the template files");

    const after = running(messages, [complete("b", "write_file", section("summary"))], "Planning the summary");
    expect(stepsOf(after.items)[0]).toMatchObject({ id: "b", state: "running", label: "Writing the summary section" });
    expect(after.items[0].key).toBe(before.items[0].key);
  });

  it("lets a later complete live call decide the activity over an earlier start-only one", () => {
    const turn = running([user("Go")], [started("a", "write_file"), complete("b", "write_file", section("summary"))]);

    expect(stepsOf(turn.items).map((s) => s.id)).toEqual(["b"]);
    expect(turn.activity).toBe("Writing the summary section");
  });

  it("keeps the items steady while three model calls of a template turn stream in", () => {
    const sections = [
      ["summary", "experience"],
      ["skills", "education"],
      ["projects", "languages"],
    ];
    const messages: ChatMessage[] = [user("Build my template")];
    let liveCalls: ChatMessage[] = [];
    let liveReasoning = "";
    const announce = (message: ChatMessage) => {
      const id = message.metadata?.tool_call_id;
      liveCalls = liveCalls.some((c) => c.metadata?.tool_call_id === id) ? liveCalls.map((c) => (c.metadata?.tool_call_id === id ? message : c)) : [...liveCalls, message];
    };
    const build = () => turnOf(messages, { lastTurnRunning: true, liveCalls, liveReasoning });

    type Replay = { label: string; apply: () => void; check?: (turn: ReturnType<typeof build>, previous: ReturnType<typeof build>) => void };
    const replay: Replay[] = [];
    sections.forEach(([first, second], k) => {
      const ids = [`m${k}a`, `m${k}b`];
      const paths = [first, second].map((name) => section(name));
      replay.push({ label: `thinking ${k}`, apply: () => (liveReasoning = `Thought ${k}`) });
      [first, second].forEach((name, n) => {
        replay.push({
          label: `start ${name}`,
          apply: () => announce(started(ids[n], "write_file")),
          check: (turn, previous) => {
            expect(turn.items.length).toBe(previous.items.length);
            expect(turn.steps).toBe(previous.steps);
            expect(turn.activity).toBe("Writing the template files");
          },
        });
        replay.push({
          label: `complete ${name}`,
          apply: () => announce(complete(ids[n], "write_file", paths[n])),
          check: (turn) => {
            const latest = turn.items.filter((item) => item.type === "group" || item.type === "step").at(-1)!;
            const steps = stepsOf([latest]);
            expect(steps.map((s) => [s.id, s.state])).toEqual(ids.slice(0, n + 1).map((id) => [id, "running"]));
            expect(latest.type).toBe(n === 0 ? "step" : "group");
          },
        });
      });
      [0, 1].forEach((n) => {
        replay.push({
          label: `saved ${sections[k][n]}`,
          apply: () => {
            messages.push(call(ids[n], "write_file", paths[n], n === 0 ? { reasoning: `Thought ${k}`, reasoning_seconds: 2 } : {}));
            liveCalls = liveCalls.filter((c) => c.metadata?.tool_call_id !== ids[n]);
            if (n === 0) liveReasoning = "";
          },
        });
      });
      [0, 1].forEach((n) => replay.push({ label: `result ${sections[k][n]}`, apply: () => messages.push(result(ids[n], "write_file")) }));
    });

    const problems: string[] = [];
    // The live thinking item has one key for every model call, so it is not followed.
    const windowOf = (items: WorkItem[]) => items.slice(-4).map((item) => item.key).filter((key) => key !== "live-thinking");
    const left = new Set<string>();
    let previous = build();
    let previousWindow = windowOf(previous.items);
    for (const { label, apply, check } of replay) {
      apply();
      const turn = build();
      if (turn.items.length < previous.items.length) problems.push(`${label}: items went from ${previous.items.length} to ${turn.items.length}`);
      const current = windowOf(turn.items);
      const back = current.filter((key) => left.has(key));
      if (back.length > 0) problems.push(`${label}: ${back.join(", ")} came back into the window`);
      previousWindow.filter((key) => !current.includes(key)).forEach((key) => left.add(key));
      check?.(turn, previous);
      previous = turn;
      previousWindow = current;
    }

    expect(problems).toEqual([]);
    expect(previous.items.length).toBeGreaterThan(4);
  });

  it("groups live calls of one kind with each other and with the saved ones", () => {
    const turn = running([user("Go"), ...finished("a", "write_file", section("skills"))], [live("b", "write_file", section("summary")), live("c", "write_file", section("education"))]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "group", state: "running", title: "Writing template files · 1 of 3" })]);
    expect(stepsOf(turn.items).map((s) => s.id)).toEqual(["a", "b", "c"]);
  });

  it("leaves out a live call whose saved row is in the turn", () => {
    const turn = running([user("Go"), call("b", "write_file", section("summary"))], [live("b", "write_file")]);

    expect(stepsOf(turn.items)).toHaveLength(1);
    expect(turn.steps).toBe(1);
    expect(stepsOf(turn.items)[0].label).toBe("Writing the summary section");
  });

  it("keeps the key of the step when the saved row replaces the live one", () => {
    const messages = [user("Go"), ...finished("a", "get_job")];
    const before = running(messages, [live("b", "write_file", section("summary"))], "Thinking it over");
    const after = running([...messages, agent("", { metadata: { reasoning: "Thinking it over" } }), call("b", "write_file", section("summary"))], []);

    expect(before.items.find((item) => item.type === "step" && item.step.id === "b")!.key).toBe(
      after.items.find((item) => item.type === "step" && item.step.id === "b")!.key
    );
  });

  it("ignores live calls when the turn is not running", () => {
    const turn = turnOf([user("Go"), ...finished("a", "get_job")], { lastTurnRunning: false, liveCalls: [live("b", "write_file", section("summary"))] });

    expect(stepsOf(turn.items).map((s) => s.id)).toEqual(["a"]);
  });

  it("shows only the last turn's live calls", () => {
    const turns = buildTurns([user("One"), agent("Done"), user("Two")], { lastTurnRunning: true, liveCalls: [live("b", "write_file", section("summary"))] });

    expect(turns[0].items).toEqual([]);
    expect(stepsOf(turns[1].items).map((s) => s.id)).toEqual(["b"]);
  });

  it("puts a started Curri's live call in its lane", () => {
    const turn = running(
      [user("Go"), call("t", "task", { description: "Fix the skills" })],
      [live("b", "write_file", section("skills"), { parent_tool_call_id: "t" })]
    );

    expect(turn.items).toHaveLength(1);
    const lane = turn.items[0] as Extract<WorkItem, { type: "lane" }>;
    expect(lane).toMatchObject({ type: "lane", state: "running", steps: 1 });
    expect(stepsOf(lane.items).map((s) => [s.id, s.state])).toEqual([["b", "running"]]);
  });

  it("counts a live skill read in the skills line", () => {
    const turn = running([user("Go")], [live("s", "read_file", { file_path: "/skills/cv/SKILL.md" }, { skill: "cv" })]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "skills", names: ["CVs"] })]);
    expect(turn.activity).toBe("Reading the rules");
  });
});

describe("skills", () => {
  it("merges consecutive skill reads into one line, named for people", () => {
    const turn = turnOf([
      user("Go"),
      ...finished("a", "read_file", { file_path: "/skills/template/SKILL.md" }, { skill: "template" }),
      ...finished("b", "read_file", { file_path: "/skills/template-design/SKILL.md" }, { skill: "template-design" }),
      ...finished("c", "read_file", { file_path: "/skills/template/SKILL.md" }, { skill: "template" }),
    ]);

    expect(turn.items).toEqual([expect.objectContaining({ type: "skills", names: ["Templates", "Template design"] })]);
    expect(turn.steps).toBe(0);
  });

  it("shows nothing for a listing under /skills", () => {
    const turn = turnOf([user("Go"), ...finished("a", "ls", { path: "/skills/" }), ...finished("b", "glob", { pattern: "/skills/*" })]);

    expect(turn.items).toEqual([]);
    expect(turn.steps).toBe(0);
  });
});

describe("started Curris", () => {
  const brief = "Tailor the Marvik CV\nUse the saved profile and keep it to one page.";
  const lane = [
    call("k1", "task", { description: brief, subagent_type: "general-purpose" }),
    call("c1", "update_summary_section", {}, { parent_tool_call_id: "k1", reasoning: "Lead with impact.", reasoning_seconds: 3 }),
    result("c1", "update_summary_section", "ok", { parent_tool_call_id: "k1", cv_id: "cv-2" }),
    agent("Summary done.", { metadata: { parent_tool_call_id: "k1" } }),
    call("c2", "get_job", {}, { parent_tool_call_id: "k1" }),
  ];

  it("puts the rows of a started Curri inside its lane, with its title, brief and report", () => {
    const turn = turnOf([user("Go"), ...lane, result("c2", "get_job", "ok", { parent_tool_call_id: "k1" }), result("k1", "task", "The Marvik CV is ready.", {}), agent("Both are ready.")]);

    expect(turn.items).toHaveLength(1);
    const item = turn.items[0];
    if (item.type !== "lane") throw new Error("expected a lane");
    expect(item).toMatchObject({ title: "Tailor the Marvik CV", brief, state: "done", steps: 2, report: "The Marvik CV is ready." });
    expect(item.items.map((i) => i.type)).toEqual(["thinking", "step", "narration", "step"]);
    expect(item.items[0]).toMatchObject({ text: "Lead with impact." });
    expect(turn.answer).toBe("Both are ready.");
  });

  it("is running while its task has no result, and stopped when the turn ended without one", () => {
    const messages = [user("Go"), ...lane];

    const running = turnOf(messages, { lastTurnRunning: true }).items[0];
    expect(running).toMatchObject({ type: "lane", state: "running" });
    expect(running.type === "lane" && stepsOf(running.items).map((s) => s.state)).toEqual(["done", "running"]);
    const stopped = turnOf(messages).items[0];
    expect(stopped).toMatchObject({ type: "lane", state: "stopped", report: null });
    expect(stopped.type === "lane" && stepsOf(stopped.items)[1].state).toBe("stopped");
  });

  it("leaves rows whose task is not in view in the turn", () => {
    const turn = turnOf([user("Go"), ...finished("c1", "get_job", {}, { parent_tool_call_id: "gone" })]);

    expect(turn.items.map((item) => item.type)).toEqual(["step"]);
  });

  it("keeps the activity on the started Curri's current step", () => {
    const turn = turnOf([user("Go"), ...lane], { lastTurnRunning: true });

    expect(turn.activity).toBe("Reading the job");
  });
});

describe("result cards", () => {
  it("makes a template card from /templates/<id>/ writes, with the last preview page and the context pill's name", () => {
    const turn = turnOf([
      user("Make a template", { contextItems: [{ type: "template", label: "ATS, minimal" }] }),
      ...finished("a", "write_file", section("summary", "tpl-9")),
      ...finished("b", "write_file", section("skills", "tpl-9")),
      ...finished("p1", "read_file", { file_path: "/templates/tpl-9/preview.png" }, {}, { images: ["data:first"] }),
      ...finished("p2", "read_file", { file_path: "/templates/tpl-9/preview.png" }, {}, { images: ["data:last"] }),
    ]);

    expect(turn.results).toEqual([
      {
        kind: "template",
        key: "template-tpl-9",
        id: "tpl-9",
        title: "ATS, minimal",
        href: "/dashboard/cv-templates/tpl-9",
        changes: ["Wrote the summary section", "Wrote the skills section"],
        image: "data:last",
      },
    ]);
  });

  it("names a template Your template without a context pill", () => {
    const turn = turnOf([user("Go"), ...finished("a", "write_file", section("summary"))]);

    expect(turn.results[0]).toMatchObject({ title: "Your template" });
  });

  it("makes a CV card per cv_id on CV-changing results, started Curris' included", () => {
    const turn = turnOf([
      user("Go"),
      ...finished("a", "update_summary_section", {}, { user_facing_msg: "Writing the summary" }, { cv_id: "cv-1" }),
      ...finished("b", "update_experience_section", {}, { user_facing_msg: "Writing the experience" }, { cv_id: "cv-1" }),
      call("k1", "task", { description: "Other CV" }),
      ...finished("c", "update_summary_section", {}, { parent_tool_call_id: "k1", user_facing_msg: "Writing the summary" }, { parent_tool_call_id: "k1", cv_id: "cv-2" }),
      ...finished("d", "get_cv_by_id", {}, {}, { cv_id: "cv-3" }),
    ]);

    expect(turn.results.map((card) => [card.kind, card.id, card.href, card.changes])).toEqual([
      ["cv", "cv-1", "/dashboard/my-cvs/cv-1", ["Wrote the summary", "Wrote the experience"]],
      ["cv", "cv-2", "/dashboard/my-cvs/cv-2", ["Wrote the summary"]],
    ]);
  });

  it("makes a profile card from profile-changing steps", () => {
    const turn = turnOf([user("Go"), ...finished("a", "add_experience_data_tool", {}, { user_facing_msg: "Adding your Curri project" })]);

    expect(turn.results).toEqual([expect.objectContaining({ kind: "profile", href: "/dashboard/profile", changes: ["Added your Curri project"] })]);
  });

  it("leaves out failed steps and makes no card for reads", () => {
    const turn = turnOf([
      user("Go"),
      call("a", "write_file", section("summary")),
      result("a", "write_file", "Validation failed", { status: "rejected" }),
      ...finished("b", "get_user_profile"),
    ]);

    expect(turn.results).toEqual([]);
  });
});

describe("event rows", () => {
  it("makes summarized and fallback system rows divider lines, apart from the work", () => {
    const turn = turnOf([
      user("Go"),
      msg("SYSTEM", "Earlier messages summarized", { metadata: { type: "context_summarized" } }),
      ...finished("a", "get_job"),
      msg("SYSTEM", "Switched to Haiku 5.5", { metadata: { type: "model_fallback", from_model: "Sonnet 5.5", to_model: "Haiku 5.5" } }),
      agent("Done"),
      msg("SYSTEM", "Heads up"),
    ]);

    expect(turn.events).toEqual([
      expect.objectContaining({ kind: "divider", text: "Earlier messages summarized", before: true }),
      expect.objectContaining({ kind: "divider", text: "Switched to Haiku 5.5", before: false }),
    ]);
    expect(turn.items).toHaveLength(1);
  });

  it("keeps summaries and errors, and closes a stopped turn with the Stopped note", () => {
    const turns = buildTurns(
      [user("Go"), msg("SYSTEM", "Summarizing conversation...", { agent_type: "summarizer", status: "pending" }), msg("ERROR", "Model unavailable"), user("Again"), agent("Done")],
      { ...done, stoppedTurns: [1] }
    );

    expect(turns[0].events.map((event) => event.kind)).toEqual(["summary", "error", "stopped"]);
    expect(turns[0].events[0]).toMatchObject({ state: "loading" });
    expect(turns[1].events).toEqual([]);
  });

  it("keeps the legacy routing and specialist rows of old chats out of the turn", () => {
    const turn = turnOf([user("Go"), ...finished("r1", "route_to"), ...finished("s1", "send_job_analysis"), agent("Done")]);

    expect(turn.items).toEqual([]);
    expect(turn.steps).toBe(0);
    expect(turn.answer).toBe("Done");
  });
});

describe("the turn's totals and context", () => {
  it("takes the run's cost and time as the turn's highest running total", () => {
    const turn = turnOf([
      user("Go"),
      agent("Half way", { credits_used: 12, elapsed_time: 3 }),
      ...finished("a", "get_job"),
      agent("Done", { credits_used: "46.5" as unknown as number, elapsed_time: 9 }),
    ]);

    expect(turn).toMatchObject({ cost: 46.5, seconds: 9 });
    expect(turnOf([user("Go"), agent("Hi")])).toMatchObject({ cost: null, seconds: null });
  });

  it("reads the context a message carried from the message, else from the turn's context event", () => {
    const carried = turnOf([user("Go", { contextItems: [{ type: "cv", label: "Backend CV", cvId: "cv-1" }] }), agent("Ok")]);
    expect(describeContextItems(carried.sentContext)).toBe("CV: Backend CV");

    const fromEvent = turnOf([user("Go"), call("t1", "get_cv", {}, { contextChangeEvent: true, context: { cvId: "cv-1", cvName: "Backend CV", type: "line", lineText: "Led a team" } })]);
    expect(describeContextItems(fromEvent.sentContext)).toBe("CV: Backend CV, CV line: Led a team");
  });

  it("starts a turn at each user message", () => {
    const turns = buildTurns([user("Hi"), agent("Hello"), user("Tailor my CV"), agent("On it")], done);

    expect(turns.map((turn) => turn.user?.content)).toEqual(["Hi", "Tailor my CV"]);
    expect(turns.map((turn) => turn.answer)).toEqual(["Hello", "On it"]);
  });

  it("keeps the context a summarized chat starts with, in a turn with no user message", () => {
    const turns = buildTurns([msg("SYSTEM", "[CURRENT CONTEXT]", { metadata: { contextChangeEvent: true, context: { jobTitle: "Designer", companyName: "Beta" } } }), user("Go")], done);

    expect(turns[0].user).toBeNull();
    expect(turns[0].sentContext.map((item) => item.label)).toEqual(["Designer at Beta"]);
  });
});

describe("activity", () => {
  const running = { lastTurnRunning: true };

  it("is the open step's label, or how many run at once", () => {
    expect(runActivity([user("Go"), call("a", "write_file", section("skills"))])).toBe("Writing the skills section");
    expect(runActivity([user("Go"), call("a", "write_file", section("skills")), call("b", "write_file", section("summary")), call("c", "write_file", section("education"))])).toBe(
      "Writing template files · 3 at once"
    );
    expect(runActivity([user("Go"), call("a", "write_file", section("skills")), call("b", "get_job")])).toBe("Working on 2 steps");
  });

  it("is Writing for text, Reading the rules for a skill, Working in between", () => {
    expect(runActivity([user("Go"), agent("Let me", { id: "streaming-agent-message" })])).toBe("Writing");
    expect(runActivity([user("Go"), call("a", "read_file", { file_path: "/skills/cv/SKILL.md" }, { skill: "cv" })])).toBe("Reading the rules");
    expect(runActivity([user("Go"), ...finished("a", "get_job")])).toBe("Working");
    expect(buildTurns([user("Go")], running)[0].activity).toBe("Working");
  });
});

describe("toolRunState", () => {
  it.each([
    ["error text", result("t", "x", "Error: no such CV")],
    ["a failed-to text", result("t", "x", "Failed to save")],
    ["an error status", result("t", "x", "done", { status: "error" })],
    ["an error field", result("t", "x", { error: "boom" })],
  ])("reads %s as an error", (_name, toolResult) => {
    expect(toolRunState(toolResult)).toBe("error");
  });

  it("reads anything else as done, and does not search a long output for error words", () => {
    expect(toolRunState(result("t", "x", { output: "Saved 3 items" }))).toBe("success");
    const posting = `Senior engineer. ${"You will own our payments platform. ".repeat(20)}Candidates who failed to ship need not apply.`;
    expect(toolRunState(result("t", "get_job", { output: posting }))).toBe("success");
    expect(toolRunState(result("t", "get_job", { output: posting, error: "Not found" }))).toBe("error");
  });
});

describe("the plan's place", () => {
  const todos = [todo("1", "completed"), todo("1.1", "completed"), todo("1.2", "in_progress"), todo("2", "pending")];

  it("goes to the last turn that wrote the plan", () => {
    const turns = buildTurns([user("A"), call("w1", "write_todo"), user("B"), call("w2", "write_todo"), user("C"), agent("Sure")], done);
    expect(planAnchorIndex(turns, todos)).toBe(1);
  });

  it("stays where it was when a later write failed", () => {
    const turns = buildTurns(
      [user("A"), ...finished("w1", "write_todo"), user("B"), call("w2", "write_todo"), result("w2", "write_todo", "Error: bad id", { status: "error" })],
      done
    );
    expect(turns.map((turn) => turn.writesPlan)).toEqual([true, false]);
    expect(planAnchorIndex(turns, todos)).toBe(0);
  });

  it("goes to the last turn when no turn in view wrote it, and nowhere without todos", () => {
    const turns = buildTurns([user("A"), agent("Hi"), user("B"), agent("Hi again")], done);
    expect(planAnchorIndex(turns, todos)).toBe(1);
    expect(planAnchorIndex(turns, [])).toBe(-1);
  });

  it("counts leaf steps, cancelled ones aside", () => {
    expect(planSteps([...todos, todo("3", "cancelled")]).map((step) => step.id)).toEqual(["1.1", "1.2", "2"]);
  });
});

describe("contextItemsFrom", () => {
  it("reads a list of items, skipping unknown ones", () => {
    expect(
      contextItemsFrom({ items: [{ type: "job", jobTitle: "Designer", companyName: "Beta" }, { type: "planet" }, null] }).map((item) => [item.type, item.label])
    ).toEqual([["job", "Designer at Beta"]]);
  });

  it("makes items from the single object older messages carry", () => {
    expect(contextItemsFrom({ jobTitle: "Designer", jobDescription: "Design." }).map((item) => item.type)).toEqual(["job"]);
    expect(contextItemsFrom({ templateId: "tpl-1" }).map((item) => item.type)).toEqual(["template"]);
    expect(contextItemsFrom({ type: "profile", entry: "Engineer at Acme" }).map((item) => item.label)).toEqual(["Engineer at Acme"]);
    expect(contextItemsFrom(null)).toEqual([]);
  });
});
