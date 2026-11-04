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
  turnItems,
  type Step,
  type Turn,
  type WorkItem,
} from "../turnModel";
import { EMPTY_TURN_STREAM, applyTurnEvents, type TurnEventInput } from "@/lib/chat/turnStream";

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

const itemsOf = (turn: Turn): WorkItem[] => turnItems(turn);
/** The turn's blocks in order, as "stretch" and "message: text". */
const layoutOf = (turn: Turn) => turn.blocks.map((block) => (block.type === "stretch" ? "stretch" : `message: ${block.text}`));
const messagesOf = (turn: Turn) => turn.blocks.flatMap((block) => (block.type === "message" ? [block.text] : []));
const CURRI = { name: "Curri", parentToolCallId: null };
/** The stream's elements after these block events (ids from 1, in order). */
const streamOf = (...events: Array<[string, unknown]>) =>
  applyTurnEvents(
    EMPTY_TURN_STREAM,
    events.map(([event, data], index): TurnEventInput => ({ id: index + 1, event, data, at: 1_000 * (index + 1) }))
  ).elements;

describe("steps", () => {
  it("merges reads of any kind into one group", () => {
    const turn = turnOf([
      user("Go"),
      ...finished("a", "get_user_profile"),
      ...finished("b", "list_user_cvs"),
      ...finished("c", "read_file", { file_path: "/notes.md" }),
    ]);

    expect(itemsOf(turn)).toEqual([expect.objectContaining({ type: "group", title: "Looked up 3 things", state: "done" })]);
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

    expect(itemsOf(turn).map((item) => item.type)).toEqual(["group", "step", "step"]);
    expect(itemsOf(turn)[0]).toMatchObject({ title: "Wrote 2 template files" });
  });

  it("labels a file step from its path, in past tense once done", () => {
    const messages = [user("Go"), ...finished("a", "write_file", section("experience")), call("b", "edit_file", { file_path: "/templates/t1/styles.css" })];

    const finishedTurn = turnOf(messages);
    expect(stepsOf(itemsOf(finishedTurn)).map((s) => [s.label, s.state])).toEqual([
      ["Wrote the experience section", "done"],
      ["Editing the global styles (stopped)", "stopped"],
    ]);
    expect(stepsOf(itemsOf(turnOf(messages, { lastTurnRunning: true })))[1]).toMatchObject({ label: "Editing the global styles", state: "running" });
  });

  it("labels a step from its own message, in past tense once done", () => {
    const turn = turnOf([user("Go"), ...finished("a", "add_project", {}, { user_facing_msg: "Adding your Curri project..." })]);

    expect(stepsOf(itemsOf(turn))[0].label).toBe("Added your Curri project");
    expect(pastTense("Writing the skills section")).toBe("Wrote the skills section");
    expect(pastTense("Updating the title")).toBe("Updated the title");
    expect(pastTense("Reading the job")).toBe("Read the job");
    expect(pastTense("Done already")).toBe("Done already");
  });

  it("does not count the plan's calls", () => {
    const turn = turnOf([user("Go"), ...finished("w", "write_todo"), ...finished("a", "get_job")]);

    expect(turn.steps).toBe(1);
    expect(itemsOf(turn)).toHaveLength(1);
  });

  it("makes a preview read an item with the pages Curri saw, merging consecutive ones", () => {
    const page = (n: number) => `data:image/jpeg;base64,page${n}`;
    const turn = turnOf([
      user("Go"),
      ...finished("a", "read_file", { file_path: "/templates/t1/preview.png" }, {}, { images: [page(1), page(2)], tool_output: "" }),
      ...finished("b", "read_file", { file_path: "/templates/t1/preview-3.png" }, {}, { images: [page(3)] }),
    ]);

    expect(itemsOf(turn)).toEqual([expect.objectContaining({ type: "preview", pages: [page(1), page(2), page(3)], templateId: "t1" })]);
  });

  it("counts a rejected write that a later write fixed", () => {
    const turn = turnOf([
      user("Go"),
      call("a", "write_file", section("summary")),
      result("a", "write_file", "Validation failed: no variables", { status: "rejected" }),
      ...finished("b", "write_file", section("summary")),
    ]);

    expect(itemsOf(turn)[0]).toMatchObject({ type: "group", issues: 1, fixed: 1 });
  });
});

describe("step wording", () => {
  const failedTurn = (name: string, input: Record<string, unknown>, callExtra: Record<string, unknown> = {}, output: unknown = "boom") =>
    stepsOf(itemsOf(turnOf([user("Go"), call("a", name, input, callExtra), result("a", name, output, { status: "error" })])))[0];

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

    expect(stepsOf(itemsOf(turnOf(messages)))[0].label).toBe("Reading the job (stopped)");
    expect(stepsOf(itemsOf(turnOf(messages, { lastTurnRunning: true })))[0].label).toBe("Reading the job");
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

    expect(stepsOf(itemsOf(turn)).map((s) => s.state)).toEqual(["done", "failed", "rejected"]);
  });

  it("falls back to the text rule for old rows without a status", () => {
    const old = (id: string, output: unknown) => {
      const row = result(id, "get_job", output);
      delete (row.metadata as Record<string, unknown>).status;
      return row;
    };
    const turn = turnOf([user("Go"), call("a", "get_job"), old("a", "Error: no such job"), call("b", "get_user_profile"), old("b", "4 roles"), call("c", "list_user_cvs"), old("c", { error: "boom" })]);

    expect(stepsOf(itemsOf(turn)).map((s) => s.state)).toEqual(["failed", "done", "failed"]);
  });

  it("reads a call with no result as running while its turn runs, else stopped", () => {
    const messages = [user("Go"), call("a", "get_job"), user("Again"), call("b", "get_job")];

    const turns = buildTurns(messages, { lastTurnRunning: true });
    expect(turns.map((turn) => stepsOf(itemsOf(turn))[0].state)).toEqual(["stopped", "running"]);
    expect(buildTurns(messages, done)[1].status).toBe("done");
    expect(stepsOf(itemsOf(buildTurns(messages, done)[1]))[0].state).toBe("stopped");
  });

  it("pairs a call with its result even when the result comes in a later turn", () => {
    const turns = buildTurns([user("Go"), call("a", "get_job"), user("And?"), result("a", "get_job")], done);

    expect(stepsOf(itemsOf(turns[0]))[0].state).toBe("done");
  });
});

describe("text and the fold layout", () => {
  it("lays Curri's text out in place between stretches of work, the last text the answer", () => {
    const turn = turnOf([user("Go"), agent("I'll read the job first."), ...finished("a", "get_job"), agent("Here is what I found.")]);

    expect(layoutOf(turn)).toEqual(["message: I'll read the job first.", "stretch", "message: Here is what I found."]);
    expect(itemsOf(turn).map((item) => item.type)).toEqual(["step"]);
    expect(turn.blocks.at(-1)).toMatchObject({ type: "message", live: false });
  });

  it("opens a new stretch after each message", () => {
    const turn = turnOf([user("Go"), ...finished("a", "get_job"), agent("Read it."), ...finished("b", "update_summary_section"), ...finished("c", "get_job"), agent("Done.")]);

    expect(layoutOf(turn)).toEqual(["stretch", "message: Read it.", "stretch", "message: Done."]);
    const stretches = turn.blocks.flatMap((block) => (block.type === "stretch" ? [block] : []));
    expect(stretches.map((s) => s.steps)).toEqual([1, 2]);
    expect(stretches.map((s) => s.key)).toEqual(["a", "b"]);
  });

  it("shows the streaming row as live text while the turn runs, and as plain text once it ended", () => {
    const messages = [user("Go"), ...finished("a", "get_job"), agent("Half of the answ", { id: "streaming-agent-message" })];

    expect(turnOf(messages, { lastTurnRunning: true }).blocks.at(-1)).toMatchObject({ type: "message", text: "Half of the answ", live: true });
    expect(turnOf(messages).blocks.at(-1)).toMatchObject({ type: "message", text: "Half of the answ", live: false });
  });

  it("keeps live text where it streams when a call follows it", () => {
    const turn = turnOf([user("Go"), agent("Let me check.", { id: "streaming-agent-message" }), call("a", "get_job")], { lastTurnRunning: true });

    expect(layoutOf(turn)).toEqual(["message: Let me check.", "stretch"]);
  });

  it("carries no message for empty content", () => {
    const turn = turnOf([user("Go"), agent("   "), ...finished("a", "get_job"), agent("")]);

    expect(layoutOf(turn)).toEqual(["stretch"]);
  });

  it("puts a text before the plan call outside, and the plan call in a stretch of its own", () => {
    const turn = turnOf([user("Go"), agent("Planning."), ...finished("w", "write_todo"), agent("All set.")]);

    expect(layoutOf(turn)).toEqual(["message: Planning.", "stretch", "message: All set."]);
    expect(itemsOf(turn)).toEqual([]);
  });
});

describe("the plan's stretch", () => {
  it("is the first stretch that wrote the plan, and the first stretch without a write in view", () => {
    const turn = turnOf([
      user("Go"),
      ...finished("a", "get_job"),
      agent("Planning."),
      ...finished("w", "write_todo"),
      agent("All set."),
      ...finished("b", "update_summary_section"),
      ...finished("w2", "write_todo"),
    ]);

    expect(turn.planKey).toBe("w");
    expect(turn.writesPlan).toBe(true);
    const noWrite = turnOf([user("Go"), ...finished("a", "get_job"), agent("Done."), ...finished("b", "update_summary_section")]);
    expect(noWrite.planKey).toBe("a");
    expect(noWrite.writesPlan).toBe(false);
    expect(turnOf([user("Go"), agent("Hi")]).planKey).toBeNull();
  });

  it("keeps a closing write_todo after the text in its own stretch, with the text as the answer message", () => {
    const turn = turnOf([user("Go"), ...finished("a", "get_job"), agent("Here is your tailored CV."), ...finished("w", "write_todo")]);

    expect(layoutOf(turn)).toEqual(["stretch", "message: Here is your tailored CV.", "stretch"]);
    expect(turn.planKey).toBe("w");
  });

  it("times a message by its row", () => {
    const turn = turnOf([user("Go"), agent("All set.", { timestamp: "2026-10-29T10:05:00Z" })]);

    expect(turn.blocks.at(-1)).toMatchObject({ type: "message", at: "2026-10-29T10:05:00Z" });
  });
});

describe("thinking", () => {
  it("puts a thinking item before the text row that carries the reasoning", () => {
    const turn = turnOf([user("Go"), agent("On it.", { metadata: { reasoning: "They want a CV.", reasoning_seconds: 6 } }), ...finished("a", "get_job"), agent("Done")]);

    expect(layoutOf(turn)).toEqual(["stretch", "message: On it.", "stretch", "message: Done"]);
    expect(itemsOf(turn).map((item) => item.type)).toEqual(["thinking", "step"]);
    expect(itemsOf(turn)[0]).toMatchObject({ text: "They want a CV.", seconds: 6, live: false });
  });

  it("puts a thinking item before the tool row that carries the reasoning", () => {
    const turn = turnOf([user("Go"), ...finished("a", "get_job", {}, { reasoning: "Read the job.", reasoning_seconds: 2 })]);

    expect(itemsOf(turn).map((item) => item.type)).toEqual(["thinking", "step"]);
  });

  it("opens a stretch with the reasoning of an answer text, ahead of the answer", () => {
    const turn = turnOf([user("Go"), agent("Quick answer", { metadata: { reasoning: "Simple question.", reasoning_seconds: 1 } })]);

    expect(layoutOf(turn)).toEqual(["stretch", "message: Quick answer"]);
    expect(itemsOf(turn)).toEqual([expect.objectContaining({ type: "thinking" })]);
  });

  it("shows the streaming thinking live, in the stretch it opens, and says Thinking", () => {
    const stream = streamOf(["block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: CURRI }], ["block_delta", { key: "c1:0", text: "Comparing the job with" }]);
    const running = buildTurns([user("Go")], { lastTurnRunning: true, stream })[0];

    expect(itemsOf(running)).toEqual([expect.objectContaining({ type: "thinking", live: true, text: "Comparing the job with", key: "c1:0" })]);
    expect(running.activity).toBe("Thinking");
    expect(running.blocks[0]).toMatchObject({ type: "stretch", running: true });
  });

  it("ends the live thinking and says Writing once the text starts, which streams outside", () => {
    const stream = streamOf(
      ["block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: CURRI }],
      ["block_delta", { key: "c1:0", text: "Comparing" }],
      ["block_end", { key: "c1:0" }],
      ["block_start", { key: "c1:1", callId: "c1", blockIndex: 1, kind: "text", agent: CURRI }],
      ["block_delta", { key: "c1:1", text: "Half of the answ" }]
    );
    const running = buildTurns([user("Go")], { lastTurnRunning: true, stream })[0];

    expect(itemsOf(running)).toEqual([expect.objectContaining({ type: "thinking", live: false })]);
    expect(running.blocks.at(-1)).toMatchObject({ type: "message", key: "c1:1", live: true, text: "Half of the answ" });
    expect(running.activity).toBe("Writing");
  });

  it("never splits a stretch on a text block that is still blank or ends blank", () => {
    const steps = (...events: Array<[string, Record<string, unknown>]>) =>
      streamOf(
        ["block_start", { key: "t1", callId: "c1", blockIndex: 0, kind: "tool_call", agent: CURRI, toolName: "get_job", toolCallId: "t1" }],
        ["block_end", { key: "t1", input: { job_id: "j" } }],
        ...events
      );
    const blankStart: Array<[string, Record<string, unknown>]> = [["block_start", { key: "c2:0", callId: "c2", blockIndex: 0, kind: "text", agent: CURRI }]];
    const layouts = [
      steps(...blankStart),
      steps(...blankStart, ["block_delta", { key: "c2:0", text: "\n\n" }]),
      steps(...blankStart, ["block_delta", { key: "c2:0", text: "\n\n" }], ["block_end", { key: "c2:0" }], ["block_start", { key: "t2", callId: "c2", blockIndex: 1, kind: "tool_call", agent: CURRI, toolName: "get_job", toolCallId: "t2" }]),
    ].map((stream) => buildTurns([user("Go")], { lastTurnRunning: true, stream })[0].blocks.map((block) => `${block.type}:${block.key}`));

    expect(layouts).toEqual([["stretch:t1"], ["stretch:t1"], ["stretch:t1"]]);
  });
});

describe("a stream that holds only the end of the run", () => {
  it("puts the saved rows it does not hold first, then lays out the stream's elements", () => {
    const stream = streamOf(
      ["block_start", { key: "c2:0", callId: "c2", blockIndex: 0, kind: "thinking", agent: CURRI }],
      ["block_delta", { key: "c2:0", text: "Now the summary." }]
    );
    const messages = [user("Go"), agent("Read it.", { metadata: { call_id: "c1", key: "c1:text" } }), ...finished("a", "get_job", {}, { call_id: "c1" })];
    const turn = buildTurns(messages, { lastTurnRunning: true, stream })[0];

    expect(layoutOf(turn)).toEqual(["message: Read it.", "stretch"]);
    expect(itemsOf(turn).map((item) => item.type)).toEqual(["step", "thinking"]);
    expect(itemsOf(turn)[1]).toMatchObject({ key: "c2:0", live: true });
  });

  it("uses the stream alone when it holds every saved row, and drops the synthetic streaming row", () => {
    const stream = streamOf(
      ["block_start", { key: "c1:1", callId: "c1", blockIndex: 1, kind: "text", agent: CURRI }],
      ["block_delta", { key: "c1:1", text: "Half" }]
    );
    const messages = [user("Go"), agent("Half", { id: "streaming-agent-message" })];
    const turn = buildTurns(messages, { lastTurnRunning: true, stream })[0];

    expect(turn.blocks).toEqual([expect.objectContaining({ type: "message", key: "c1:1", text: "Half", live: true })]);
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

    expect(itemsOf(turn)).toEqual([expect.objectContaining({ type: "skills", names: ["Templates", "Template design"] })]);
    expect(turn.steps).toBe(0);
  });

  it("shows nothing for a listing under /skills", () => {
    const turn = turnOf([user("Go"), ...finished("a", "ls", { path: "/skills/" }), ...finished("b", "glob", { pattern: "/skills/*" })]);

    expect(itemsOf(turn)).toEqual([]);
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

    expect(itemsOf(turn)).toHaveLength(1);
    const item = itemsOf(turn)[0];
    if (item.type !== "lane") throw new Error("expected a lane");
    expect(item).toMatchObject({ title: "Tailor the Marvik CV", brief, state: "done", steps: 2, report: "The Marvik CV is ready." });
    expect(item.items.map((i) => i.type)).toEqual(["thinking", "step", "narration", "step"]);
    expect(item.items[0]).toMatchObject({ text: "Lead with impact." });
    expect(messagesOf(turn)).toEqual(["Both are ready."]);
  });

  it("is running while its task has no result, and stopped when the turn ended without one", () => {
    const messages = [user("Go"), ...lane];

    const running = itemsOf(turnOf(messages, { lastTurnRunning: true }))[0];
    expect(running).toMatchObject({ type: "lane", state: "running" });
    expect(running.type === "lane" && stepsOf(running.items).map((s) => s.state)).toEqual(["done", "running"]);
    const stopped = itemsOf(turnOf(messages))[0];
    expect(stopped).toMatchObject({ type: "lane", state: "stopped", report: null });
    expect(stopped.type === "lane" && stepsOf(stopped.items)[1].state).toBe("stopped");
  });

  it("leaves rows whose task is not in view in the turn", () => {
    const turn = turnOf([user("Go"), ...finished("c1", "get_job", {}, { parent_tool_call_id: "gone" })]);

    expect(itemsOf(turn).map((item) => item.type)).toEqual(["step"]);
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
    expect(itemsOf(turn)).toHaveLength(1);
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

    expect(itemsOf(turn)).toEqual([]);
    expect(turn.steps).toBe(0);
    expect(messagesOf(turn)).toEqual(["Done"]);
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
    expect(turns.map((turn) => messagesOf(turn))).toEqual([["Hello"], ["On it"]]);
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

describe("a reply with no text and no tool call", () => {
  const read = { file_path: "/templates/t1/global.css" };
  const thinking = (callId: string, text: string): Array<[string, unknown]> => [
    ["block_start", { key: `${callId}:0`, callId, kind: "thinking", agent: CURRI }],
    ["block_delta", { key: `${callId}:0`, text }],
    ["block_end", { key: `${callId}:0` }],
  ];
  const thoughts = (turn: Turn) => itemsOf(turn).flatMap((item) => (item.type === "thinking" ? [item.text] : []));
  /** The backend sends credits_used as a string. */
  const credits = (value: string) => value as unknown as number;

  it("leaves the turn's work and its thinking in the Fold when the turn ends", () => {
    const stream = streamOf(
      ...thinking("c1", "Let me read the styles"),
      ["block_start", { key: "r1", callId: "c1", kind: "tool_call", toolName: "read_file", toolCallId: "r1", agent: CURRI }],
      ["block_end", { key: "r1", input: read }],
      ...thinking("c2", "A long think that ends in no reply"),
      ["end", { status: "COMPLETE" }]
    );

    const turn = turnOf([user("Design this template")], { lastTurnRunning: false, stream });

    expect(layoutOf(turn)).toEqual(["stretch"]);
    expect(thoughts(turn)).toEqual(["Let me read the styles", "A long think that ends in no reply"]);
    expect(stepsOf(itemsOf(turn))).toHaveLength(1);
  });

  it("fills its thinking from the saved row, with no message and no second item", () => {
    const row = agent("", { metadata: { reasoning: "The full thought", reasoning_seconds: 39, call_id: "c2", key: "c2:text" } });
    const stream = streamOf(...thinking("c2", "The full"), ["message", row], ["end", { status: "COMPLETE" }]);

    const turn = turnOf([user("Design this template"), row], { lastTurnRunning: false, stream });

    expect(layoutOf(turn)).toEqual(["stretch"]);
    expect(itemsOf(turn)).toEqual([expect.objectContaining({ type: "thinking", text: "The full thought", seconds: 39 })]);
  });

  it("shows the same work after a reload", () => {
    const rows = [
      user("Design this template"),
      ...finished("r1", "read_file", read, { reasoning: "Let me read the styles", reasoning_seconds: 2, call_id: "c1" }),
      agent("", { metadata: { reasoning: "A long think that ends in no reply", reasoning_seconds: 39, call_id: "c2", key: "c2:text" } }),
    ];

    const turn = turnOf(rows);

    expect(layoutOf(turn)).toEqual(["stretch"]);
    expect(thoughts(turn)).toEqual(["Let me read the styles", "A long think that ends in no reply"]);
    expect(stepsOf(itemsOf(turn))).toHaveLength(1);
  });

  it("keeps the time and cost of a reply of reasoning only after a reload", () => {
    const row = agent("", {
      elapsed_time: 40.23,
      credits_used: credits("7.0812"),
      metadata: { reasoning: "The full thought", reasoning_seconds: 39, call_id: "c2", key: "c2:text" },
    });

    const turn = turnOf([user("Continue"), row]);
    const stretch = turn.blocks.find((block) => block.type === "stretch");

    expect(stretch).toMatchObject({ seconds: 40.23, cost: 7.0812 });
  });

  it("keeps the time and cost of a reply of reasoning only while streaming", () => {
    const row = agent("", {
      elapsed_time: 40.23,
      credits_used: credits("7.0812"),
      metadata: { reasoning: "The full thought", reasoning_seconds: 39, call_id: "c2", key: "c2:text" },
    });
    const stream = streamOf(...thinking("c2", "The full"), ["message", row], ["end", { status: "COMPLETE" }]);

    const turn = turnOf([user("Continue"), row], { lastTurnRunning: false, stream });
    const stretch = turn.blocks.find((block) => block.type === "stretch");

    expect(stretch).toMatchObject({ seconds: 40.23, cost: 7.0812 });
  });

  it("counts the cumulative time and cost of empty replies after a tool call", () => {
    const rows = [
      user("Continue"),
      msg("TOOL_CALL", "read_file", {
        elapsed_time: 56,
        credits_used: credits("27.41"),
        metadata: { type: "tool_call", tool_call_id: "r1", tool_name: "read_file", tool_input: read, call_id: "c1" },
      }),
      result("r1", "read_file"),
      agent("", { elapsed_time: 95.6, credits_used: credits("34.89"), metadata: { reasoning: "First thought", call_id: "c2", key: "c2:text" } }),
      agent("", { elapsed_time: 133.22, credits_used: credits("41.97"), metadata: { reasoning: "Second thought", call_id: "c3", key: "c3:text" } }),
    ];

    const turn = turnOf(rows);
    const stretches = turn.blocks.filter((block) => block.type === "stretch");

    expect(stretches).toHaveLength(1);
    expect(stretches[0]).toMatchObject({ seconds: 133.22, cost: 41.97 });
  });

  it("adds no thinking item for an empty row with no reasoning", () => {
    const row = agent("", { elapsed_time: 5, credits_used: credits("1.5"), metadata: { call_id: "c2", key: "c2:text" } });
    const stream = streamOf(["message", row], ["end", { status: "COMPLETE" }]);

    expect(() => turnOf([user("Continue"), row])).not.toThrow();
    expect(() => turnOf([user("Continue"), row], { lastTurnRunning: false, stream })).not.toThrow();
    expect(thoughts(turnOf([user("Continue"), row]))).toEqual([]);
    expect(thoughts(turnOf([user("Continue"), row], { lastTurnRunning: false, stream }))).toEqual([]);
  });
});
