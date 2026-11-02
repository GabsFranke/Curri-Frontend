import type { ChatMessage } from "../../../types/chat.types";
import type { TodoItem } from "@/hooks/useTodoState";
import {
  buildTurns,
  contextItemsFrom,
  describeContextItems,
  isShownByPlan,
  planAnchorIndex,
  planInsertIndex,
  planSteps,
  summarizeTurn,
  toolRunState,
} from "../turnModel";

let seq = 0;
const msg = (role: ChatMessage["role"], content: ChatMessage["content"], extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `m${++seq}`,
  role,
  content,
  timestamp: `2026-10-29T10:00:${String(seq).padStart(2, "0")}Z`,
  agent_type: null,
  metadata: null,
  ...extra,
});
const user = (text: string, metadata: ChatMessage["metadata"] = null) => msg("USER", text, { metadata });
const agent = (text: string, extra: Partial<ChatMessage> = {}) => msg("AGENT", text, extra);
const call = (id: string, name: string, extra: Record<string, unknown> = {}) =>
  msg("TOOL_CALL", name, { metadata: { type: "tool_call", tool_call_id: id, tool_name: name, ...extra } });
const result = (id: string, name: string, output: unknown = "ok", extra: Record<string, unknown> = {}) =>
  msg("TOOL_RESULT", "", { metadata: { type: "tool_result", tool_call_id: id, tool_name: name, tool_output: output, ...extra } });
const todo = (id: string, status: TodoItem["status"], content = `Step ${id}`): TodoItem => ({ id, content, status, owner: null, details: null });

describe("buildTurns", () => {
  it("starts a turn at each user message", () => {
    const turns = buildTurns([user("Hi"), agent("Hello"), user("Tailor my CV"), agent("On it")]);

    expect(turns).toHaveLength(2);
    expect(turns.map((turn) => turn.user?.content)).toEqual(["Hi", "Tailor my CV"]);
    expect(turns[1].parts).toEqual([expect.objectContaining({ kind: "text" })]);
  });

  it("pairs a tool call with its result by tool_call_id, even when the result comes in a later turn", () => {
    const turns = buildTurns([user("Go"), call("t1", "get_profile"), user("And?"), result("t1", "get_profile")]);

    expect(turns[0].parts).toEqual([expect.objectContaining({ kind: "tool", state: "success", toolResult: expect.anything() })]);
    // The result shows with its call, never on its own.
    expect(turns[1].parts).toEqual([]);
  });

  it("reads a call with no result as running, or as the tool state manager says", () => {
    expect(buildTurns([user("Go"), call("t1", "get_profile")])[0].parts[0]).toMatchObject({ state: "loading" });
    const turns = buildTurns([user("Go"), call("t1", "get_profile")], (id) =>
      id === "t1" ? ({ state: "error" } as never) : undefined
    );
    expect(turns[0].parts[0]).toMatchObject({ state: "error" });
  });

  it("shows the tool steps of a started copy of Curri, whose own text never arrives", () => {
    const task = call("k1", "task", { tool_input: { description: "Draft the summary", subagent_type: "general-purpose" } });
    const inner = msg("TOOL_CALL", "get_profile", {
      metadata: { type: "tool_call", tool_call_id: "k2", tool_name: "get_profile", agentName: "general-purpose" },
    });
    const turns = buildTurns([user("Go"), task, inner, result("k2", "get_profile"), result("k1", "task"), agent("Done")]);

    expect(turns[0].parts.map((part) => part.kind)).toEqual(["tool", "tool", "text"]);
  });

  it("keeps the legacy routing and specialist rows of old chats out of the parts", () => {
    const turns = buildTurns([
      user("Go"),
      call("r1", "route_to"),
      result("r1", "route_to"),
      call("s1", "send_job_analysis"),
      result("s1", "send_job_analysis"),
      agent("Done"),
    ]);

    expect(turns[0].parts.map((part) => part.kind)).toEqual(["text"]);
  });

  it("builds context groups from legacy specialist rows that stay hidden", () => {
    const gathered = call("s1", "send_job_analysis", {
      context_metadata: { type: "context_gathering", agent: "analyst", category: "Job analysis", item_label: "Requirements", item_id: "job_analysis", raw_data: {} },
    });
    const turns = buildTurns([user("Go"), gathered, agent("Done")]);

    expect(turns[0].parts.map((part) => part.kind)).toEqual(["text"]);
    expect(turns[0].contextGroups).toHaveLength(1);
  });

  it("builds context groups from context_metadata", () => {
    const gathered = call("s1", "analyze_job", {
      context_metadata: { type: "context_gathering", agent: "analyst", category: "Job analysis", item_label: "Requirements", item_id: "job_analysis", raw_data: {} },
    });
    const turns = buildTurns([user("Go"), gathered, agent("Done")]);

    expect(turns[0].contextGroups).toEqual([
      expect.objectContaining({ category: "Job analysis", items: [expect.objectContaining({ itemLabel: "Requirements" })] }),
    ]);
  });

  it("keeps errors, summaries and other system messages", () => {
    const turns = buildTurns([
      user("Go"),
      msg("ERROR", "Model unavailable"),
      msg("SYSTEM", "Summarizing conversation...", { agent_type: "summarizer", status: "pending" }),
      msg("SYSTEM", "Heads up"),
    ]);

    expect(turns[0].parts).toEqual([
      expect.objectContaining({ kind: "error" }),
      expect.objectContaining({ kind: "summary", state: "loading" }),
      expect.objectContaining({ kind: "note" }),
    ]);
  });

  it("takes the run's cost and time as the turn's highest running total", () => {
    const turns = buildTurns([
      user("Go"),
      call("t1", "get_profile"),
      agent("Half way", { credits_used: 12, elapsed_time: 3 }),
      agent("Done", { credits_used: 46, elapsed_time: 9 }),
    ]);

    expect(turns[0]).toMatchObject({ creditsUsed: 46, elapsedTime: 9 });
  });

  it("reads a live message's cost, a Prisma Decimal sent as a string", () => {
    const turns = buildTurns([
      user("Go"),
      agent("Half way", { credits_used: "0.4612" as unknown as number }),
      agent("Done", { credits_used: "12.5" as unknown as number }),
      agent("Odd", { credits_used: "n/a" as unknown as number }),
    ]);

    expect(turns[0].creditsUsed).toBe(12.5);
  });

  it("reads a call with no result as stopped once its turn is over", () => {
    const messages = [user("Go"), call("t1", "get_profile"), user("Again"), call("t2", "get_jobs")];

    const running = buildTurns(messages, undefined, { lastTurnRunning: true });
    expect(running.map((turn) => turn.parts[0])).toEqual([
      expect.objectContaining({ state: "stopped" }),
      expect.objectContaining({ state: "loading" }),
    ]);
    expect(buildTurns(messages, undefined, { lastTurnRunning: false })[1].parts[0]).toMatchObject({ state: "stopped" });
  });

  it("closes the stopped turns with the stopped note", () => {
    const turns = buildTurns([user("Go"), agent("Half"), user("Again"), agent("Done")], undefined, { stoppedTurns: [1] });

    expect(turns[0].parts.at(-1)).toMatchObject({ kind: "note", message: expect.objectContaining({ metadata: { type: "stopped_note" } }) });
    expect(turns[1].parts.map((part) => part.kind)).toEqual(["text"]);
  });

  it("reads the context a message carried from the message, else from the turn's context event", () => {
    const carried = buildTurns([user("Go", { contextItems: [{ type: "cv", label: "Backend CV", cvId: "cv-1" }] }), agent("Ok")]);
    expect(describeContextItems(carried[0].sentContext)).toBe("CV: Backend CV");

    const fromEvent = buildTurns([
      user("Go"),
      call("t1", "get_cv", { contextChangeEvent: true, context: { cvId: "cv-1", cvName: "Backend CV", type: "line", lineText: "Led a team" } }),
    ]);
    expect(describeContextItems(fromEvent[0].sentContext)).toBe("CV: Backend CV, CV line: Led a team");
  });

  it("shows the context a summarized chat starts with as its own part", () => {
    const turns = buildTurns([
      msg("SYSTEM", "[CURRENT CONTEXT]", { metadata: { contextChangeEvent: true, context: { jobTitle: "Designer", companyName: "Beta" } } }),
      user("Go"),
    ]);

    expect(turns[0].parts).toEqual([expect.objectContaining({ kind: "context", items: [expect.objectContaining({ type: "job", label: "Designer at Beta" })] })]);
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

  it("reads anything else as done", () => {
    expect(toolRunState(result("t", "x", { output: "Saved 3 items" }))).toBe("success");
  });

  it("does not search a long output (a job description) for error words", () => {
    const posting = `Senior engineer. ${"You will own our payments platform. ".repeat(20)}Candidates who failed to ship need not apply.`;
    expect(toolRunState(result("t", "get_job", { output: posting }))).toBe("success");
    expect(toolRunState(result("t", "get_job", { output: posting, error: "Not found" }))).toBe("error");
  });
});

describe("the plan's place", () => {
  const todos = [todo("1", "completed"), todo("1.1", "completed"), todo("1.2", "in_progress"), todo("2", "pending")];

  it("goes to the last turn that wrote the plan", () => {
    const turns = buildTurns([user("A"), call("w1", "write_todo"), user("B"), call("w2", "write_todo"), user("C"), agent("Sure")]);
    expect(planAnchorIndex(turns, todos)).toBe(1);
  });

  it("stays where it was when a later write failed", () => {
    const turns = buildTurns([user("A"), call("w1", "write_todo"), result("w1", "write_todo"), user("B"), call("w2", "write_todo"), result("w2", "write_todo", "Error: bad id")]);
    expect(planAnchorIndex(turns, todos)).toBe(0);
  });

  it("goes to the last turn when no turn in view wrote it, and nowhere without todos", () => {
    const turns = buildTurns([user("A"), agent("Hi"), user("B"), agent("Hi again")]);
    expect(planAnchorIndex(turns, todos)).toBe(1);
    expect(planAnchorIndex(turns, [])).toBe(-1);
  });

  it("sits after Curri's first paragraph when it came before the plan was written", () => {
    const [turn] = buildTurns([user("Go"), agent("I'll read the posting first."), call("w1", "write_todo"), call("t1", "get_profile"), agent("Done")]);
    expect(planInsertIndex(turn)).toBe(1);
  });

  it("sits where the plan was written when that came first, and at the top without either", () => {
    const [written] = buildTurns([user("Go"), call("t0", "get_profile"), call("w1", "write_todo"), agent("Done")]);
    expect(planInsertIndex(written)).toBe(1);
    const [bare] = buildTurns([user("Go"), call("t0", "get_profile")]);
    expect(planInsertIndex(bare)).toBe(0);
  });

  it("hides the plan's own steps unless one failed", () => {
    const [turn] = buildTurns([user("Go"), call("w1", "write_todo"), result("w1", "write_todo"), call("w2", "write_todo"), result("w2", "write_todo", "Error: bad id")]);
    expect(turn.parts.map(isShownByPlan)).toEqual([true, false]);
  });

  it("counts leaf steps, cancelled ones aside", () => {
    expect(planSteps([...todos, todo("3", "cancelled")]).map((step) => step.id)).toEqual(["1.1", "1.2", "2"]);
  });
});

describe("summarizeTurn", () => {
  it("counts the plan's steps when the turn has the plan, else its tool steps", () => {
    const [turn] = buildTurns([user("Go"), call("t1", "get_profile"), call("t2", "get_jobs"), agent("Done", { credits_used: 46 })]);

    expect(summarizeTurn(turn, null)).toEqual({ steps: 2, creditsUsed: 46, elapsedTime: null, contextCount: 0 });
    expect(summarizeTurn(turn, 3).steps).toBe(3);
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
