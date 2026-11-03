import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import {
  EMPTY_TURN_STREAM,
  applyTurnEvent,
  applyTurnEvents,
  finishTurnStream,
  parseSseId,
  type TurnEventInput,
  type TurnStream,
} from "../turnStream";

const CURRI = { name: "Curri", parentToolCallId: null };

let seq = 0;
const ev = (event: string, data: unknown): TurnEventInput => ({ id: ++seq, event, data });

const row = (role: string, id: string, metadata: Record<string, unknown>, content: unknown = ""): ChatMessage =>
  ({ id, role, content, timestamp: "2026-11-03T10:00:00Z", agent_type: null, metadata }) as unknown as ChatMessage;

const shape = (stream: TurnStream) => stream.elements.map((e) => `${e.key}=${e.state}`);

beforeEach(() => {
  seq = 0;
});

describe("a Bedrock-shaped call: thinking, text, two tool calls", () => {
  const events: { name: string; event: TurnEventInput; expected: string[] }[] = [];
  const step = (name: string, event: string, data: unknown, expected: string[]) =>
    events.push({ name, event: ev(event, data), expected });

  const T = "c1:0";
  const X = "c1:1";
  step("thinking starts", "block_start", { key: T, callId: "c1", blockIndex: 0, kind: "thinking", agent: CURRI }, [`${T}=streaming`]);
  step("thinking delta", "block_delta", { key: T, text: "Let me " }, [`${T}=streaming`]);
  step("thinking delta 2", "block_delta", { key: T, text: "think." }, [`${T}=streaming`]);
  step("thinking ends as the text starts", "block_end", { key: T }, [`${T}=done`]);
  step("text starts", "block_start", { key: X, callId: "c1", blockIndex: 1, kind: "text", agent: CURRI }, [`${T}=done`, `${X}=streaming`]);
  step("text delta", "block_delta", { key: X, text: "I will read it." }, [`${T}=done`, `${X}=streaming`]);
  step("text ends as tool call 1 starts", "block_end", { key: X }, [`${T}=done`, `${X}=done`]);
  step("tool call 1 starts", "block_start", { key: "toolu_1", callId: "c1", blockIndex: 2, kind: "tool_call", agent: CURRI, toolName: "read_file" }, [
    `${T}=done`,
    `${X}=done`,
    "toolu_1=writing",
  ]);
  step("tool call 2 starts", "block_start", { key: "toolu_2", callId: "c1", blockIndex: 3, kind: "tool_call", agent: CURRI, toolName: "ls" }, [
    `${T}=done`,
    `${X}=done`,
    "toolu_1=writing",
    "toolu_2=writing",
  ]);
  step("tool call 1 ends (the next block started)", "block_end", { key: "toolu_1", input: { path: "/a" } }, [
    `${T}=done`,
    `${X}=done`,
    "toolu_1=running",
    "toolu_2=writing",
  ]);
  step("tool call 2 ends (the stream ended)", "block_end", { key: "toolu_2", input: {} }, [
    `${T}=done`,
    `${X}=done`,
    "toolu_1=running",
    "toolu_2=running",
  ]);
  const settled = [`${T}=done`, `${X}=done`, "toolu_1=running", "toolu_2=running"];
  step("saved AGENT row", "message", row("AGENT", "a1", { call_id: "c1", key: "c1:text", reasoning: "Let me think. Then more." }, "I will read it."), settled);
  step("saved TOOL_CALL 1", "message", row("TOOL_CALL", "tc1", { call_id: "c1", key: "toolu_1", tool_name: "read_file", tool_input: { path: "/a" }, block_index: 2 }), settled);
  step("saved TOOL_CALL 2", "message", row("TOOL_CALL", "tc2", { call_id: "c1", key: "toolu_2", tool_name: "ls", tool_input: {}, block_index: 3 }), settled);
  step("result 1 ok", "message", row("TOOL_RESULT", "r1", { key: "toolu_1", status: "ok" }, "contents"), [`${T}=done`, `${X}=done`, "toolu_1=done", "toolu_2=running"]);
  step("result 2 error", "message", row("TOOL_RESULT", "r2", { key: "toolu_2", status: "error" }, "boom"), [`${T}=done`, `${X}=done`, "toolu_1=done", "toolu_2=failed"]);
  step("end", "end", { status: "done" }, [`${T}=done`, `${X}=done`, "toolu_1=done", "toolu_2=failed"]);

  it("keeps every element, in the order of its first block_start, with the expected states after each event", () => {
    let stream = EMPTY_TURN_STREAM;
    let previousKeys: string[] = [];
    for (const { name, event, expected } of events) {
      stream = applyTurnEvent(stream, event);
      expect({ name, shape: shape(stream) }).toEqual({ name, shape: expected });
      const keys = stream.elements.map((e) => e.key);
      expect(keys.slice(0, previousKeys.length)).toEqual(previousKeys);
      previousKeys = keys;
      expect(stream.lastSeq).toBe(event.id);
    }
    expect(previousKeys).toEqual([T, X, "toolu_1", "toolu_2"]);
  });

  it("fills the rows, the input, the reasoning and the results", () => {
    const stream = applyTurnEvents(EMPTY_TURN_STREAM, events.map((e) => e.event));
    const [thinking, text, call1, call2] = stream.elements;
    expect(thinking.text).toBe("Let me think. Then more.");
    expect(thinking.row).toBeNull();
    expect(text.text).toBe("I will read it.");
    expect(text.row?.id).toBe("a1");
    expect(call1).toMatchObject({ toolName: "read_file", input: { path: "/a" }, invalid: false });
    expect(call1.row?.id).toBe("tc1");
    expect(call1.result?.id).toBe("r1");
    expect(call2.input).toEqual({});
    expect(call2.result?.id).toBe("r2");
  });

  it("produces no new state object for an event that changes nothing", () => {
    const stream = applyTurnEvents(EMPTY_TURN_STREAM, events.map((e) => e.event));
    const again = applyTurnEvent(stream, ev("block_delta", { key: "unknown", text: "x" }));
    expect(again.elements).toBe(stream.elements);
  });
});

describe("idempotence by SSE id", () => {
  const start = { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI };

  it("ignores an event whose id is at or below the last applied one", () => {
    let stream = applyTurnEvent(EMPTY_TURN_STREAM, { id: 1, event: "block_start", data: start });
    stream = applyTurnEvent(stream, { id: 2, event: "block_delta", data: { key: "c1:0", text: "Hel" } });
    const replayed = applyTurnEvent(stream, { id: 2, event: "block_delta", data: { key: "c1:0", text: "Hel" } });
    const older = applyTurnEvent(stream, { id: 1, event: "block_start", data: { ...start, key: "other" } });
    expect(replayed).toBe(stream);
    expect(older).toBe(stream);
    expect(stream.elements[0].text).toBe("Hel");
  });

  it("applies a replayed batch once, whatever overlaps what was applied", () => {
    const first: TurnEventInput[] = [
      { id: 1, event: "block_start", data: start },
      { id: 2, event: "block_delta", data: { key: "c1:0", text: "A" } },
      { id: 3, event: "block_delta", data: { key: "c1:0", text: "B" } },
    ];
    const replay: TurnEventInput[] = [...first.slice(1), { id: 4, event: "block_delta", data: { key: "c1:0", text: "C" } }];
    const stream = applyTurnEvents(applyTurnEvents(EMPTY_TURN_STREAM, first), replay);
    expect(stream.elements[0].text).toBe("ABC");
    expect(stream.lastSeq).toBe(4);
  });

  it("lets events that the turn does not use advance the id", () => {
    const stream = applyTurnEvent(EMPTY_TURN_STREAM, { id: 7, event: "token", data: { text: "hi" } });
    expect(stream.lastSeq).toBe(7);
    expect(stream.elements).toEqual([]);
  });

  it("applies an event without an id and leaves the id alone", () => {
    const stream = applyTurnEvent(EMPTY_TURN_STREAM, { id: null, event: "block_start", data: start });
    expect(stream.elements).toHaveLength(1);
    expect(stream.lastSeq).toBe(0);
  });

  it("does not start the same block twice", () => {
    let stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("block_start", start));
    stream = applyTurnEvent(stream, ev("block_start", start));
    expect(stream.elements).toHaveLength(1);
  });

  it("reads the id of an SSE message", () => {
    expect(parseSseId("12")).toBe(12);
    expect(parseSseId("")).toBeNull();
    expect(parseSseId(undefined)).toBeNull();
    expect(parseSseId("abc")).toBeNull();
  });
});

describe("saved rows without an element", () => {
  it("appends an AGENT row, its reasoning first", () => {
    const stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("message", row("AGENT", "a9", { call_id: "c9", key: "c9:text", reasoning: "Because." }, "The answer.")));
    expect(stream.elements.map((e) => [e.key, e.kind, e.state, e.text])).toEqual([
      ["c9:thinking", "thinking", "done", "Because."],
      ["c9:text", "text", "done", "The answer."],
    ]);
    expect(stream.elements[1].row?.id).toBe("a9");
  });

  it("appends the reasoning a TOOL_CALL row carries before its call, with the seconds, once per model call", () => {
    let stream = applyTurnEvent(
      EMPTY_TURN_STREAM,
      ev("message", row("TOOL_CALL", "tc1", { call_id: "c9", key: "toolu_1", tool_name: "grep", reasoning: "Search first.", reasoning_seconds: 3 }))
    );
    stream = applyTurnEvent(stream, ev("message", row("TOOL_CALL", "tc2", { call_id: "c9", key: "toolu_2", tool_name: "ls" })));
    expect(stream.elements.map((e) => [e.key, e.kind, e.text, e.seconds])).toEqual([
      ["c9:thinking", "thinking", "Search first.", 3],
      ["toolu_1", "tool_call", "", null],
      ["toolu_2", "tool_call", "", null],
    ]);
  });

  it("fills a streamed thinking element from the row that carries it, in place", () => {
    let stream = applyTurnEvents(EMPTY_TURN_STREAM, [
      ev("block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: CURRI }),
      ev("block_start", { key: "toolu_1", callId: "c1", blockIndex: 1, kind: "tool_call", agent: CURRI, toolName: "grep" }),
    ]);
    stream = applyTurnEvent(stream, ev("message", row("TOOL_CALL", "tc1", { call_id: "c1", key: "toolu_1", tool_name: "grep", reasoning: "Search first.", reasoning_seconds: 3 })));
    expect(stream.elements.map((e) => [e.key, e.state, e.text, e.seconds])).toEqual([
      ["c1:0", "done", "Search first.", 3],
      ["toolu_1", "writing", "", null],
    ]);
  });

  it("stamps an element with the event's time, or the row's time for a saved row", () => {
    const streamed = applyTurnEvent(EMPTY_TURN_STREAM, { ...ev("block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI }), at: 5000 });
    expect(streamed.elements[0].at).toBe(5000);
    const fromRow = applyTurnEvent(EMPTY_TURN_STREAM, { ...ev("message", row("AGENT", "a1", { call_id: "c2", key: "c2:text" }, "Hi")), at: 5000 });
    expect(fromRow.elements[0].at).toBe(new Date("2026-11-03T10:00:00Z").getTime());
  });

  it("appends a TOOL_CALL row as a running call, and its result settles it", () => {
    let stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("message", row("TOOL_CALL", "tc", { call_id: "c9", key: "toolu_9", tool_name: "grep", tool_input: { pattern: "x" } })));
    expect(stream.elements[0]).toMatchObject({ key: "toolu_9", kind: "tool_call", state: "running", toolName: "grep", input: { pattern: "x" } });
    stream = applyTurnEvent(stream, ev("message", row("TOOL_RESULT", "tr", { key: "toolu_9", status: "rejected" })));
    expect(stream.elements).toHaveLength(1);
    expect(stream.elements[0].state).toBe("rejected");
  });

  it("appends a TOOL_RESULT row whose call it never saw", () => {
    const stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("message", row("TOOL_RESULT", "tr", { key: "toolu_8", status: "ok", tool_name: "ls" })));
    expect(stream.elements[0]).toMatchObject({ key: "toolu_8", state: "done", toolName: "ls" });
    expect(stream.elements[0].result?.id).toBe("tr");
  });

  it("appends an older row that has no key or call id, once", () => {
    const old = row("AGENT", "legacy-1", {}, "An old reply");
    let stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("message", old));
    stream = applyTurnEvent(stream, ev("message", old));
    expect(stream.elements).toHaveLength(1);
    expect(stream.elements[0]).toMatchObject({ key: "legacy-1", text: "An old reply", state: "done" });
  });

  it("ignores USER rows", () => {
    const stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("message", row("USER", "u1", {}, "Hi")));
    expect(stream.elements).toEqual([]);
  });

  it("maps a result without a status by its text", () => {
    let stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("block_start", { key: "t", callId: "c", kind: "tool_call", agent: CURRI, toolName: "ls" }));
    stream = applyTurnEvent(stream, ev("message", row("TOOL_RESULT", "r", { key: "t" }, "Error: no such file")));
    expect(stream.elements[0].state).toBe("failed");
  });
});

describe("a started Curri", () => {
  it("carries the parent tool call id on its elements and keeps its place among Curri's", () => {
    const lane = { name: "Curri", parentToolCallId: "toolu_task" };
    const events = [
      ev("block_start", { key: "c1:0", callId: "c1", kind: "tool_call", agent: CURRI, toolName: "task", toolCallId: "toolu_task" }),
      ev("block_start", { key: "c2:0", callId: "c2", kind: "thinking", agent: lane }),
      ev("block_start", { key: "toolu_in", callId: "c2", kind: "tool_call", agent: lane, toolName: "read_file" }),
    ];
    const stream = applyTurnEvents(EMPTY_TURN_STREAM, events);
    expect(stream.elements.map((e) => [e.key, e.agent.parentToolCallId])).toEqual([
      ["c1:0", null],
      ["c2:0", "toolu_task"],
      ["toolu_in", "toolu_task"],
    ]);
  });

  it("takes the parent of an appended row from its metadata", () => {
    const stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("message", row("TOOL_CALL", "tc", { call_id: "c2", key: "toolu_x", parent_tool_call_id: "toolu_task" })));
    expect(stream.elements[0].agent.parentToolCallId).toBe("toolu_task");
  });
});

describe("an unparseable tool input", () => {
  it("runs the call with a null input, marked invalid, and a saved row does not fill it", () => {
    let stream = applyTurnEvent(EMPTY_TURN_STREAM, ev("block_start", { key: "t", callId: "c", kind: "tool_call", agent: CURRI, toolName: "write_file" }));
    stream = applyTurnEvent(stream, ev("block_end", { key: "t", input: null, invalid: true }));
    expect(stream.elements[0]).toMatchObject({ state: "running", input: null, invalid: true });
    stream = applyTurnEvent(stream, ev("message", row("TOOL_CALL", "tc", { key: "t", tool_input: { path: "/x" } })));
    expect(stream.elements[0].input).toBeNull();
    expect(stream.elements[0].row?.id).toBe("tc");
  });
});

describe("the end of the run", () => {
  const unfinished = () => {
    const events = [
      ev("block_start", { key: "c1:0", callId: "c1", kind: "thinking", agent: CURRI }),
      ev("block_start", { key: "c1:1", callId: "c1", kind: "text", agent: CURRI }),
      ev("block_start", { key: "t1", callId: "c1", kind: "tool_call", agent: CURRI, toolName: "ls" }),
      ev("block_start", { key: "t2", callId: "c1", kind: "tool_call", agent: CURRI, toolName: "grep" }),
      ev("block_end", { key: "t1", input: {} }),
      ev("block_start", { key: "t3", callId: "c1", kind: "tool_call", agent: CURRI, toolName: "glob" }),
      ev("message", row("TOOL_RESULT", "r1", { key: "t1", status: "ok" })),
    ];
    return applyTurnEvents(EMPTY_TURN_STREAM, events);
  };

  it("ends streaming elements as done and unfinished tool calls as stopped, on end", () => {
    const stream = applyTurnEvent(unfinished(), ev("end", { status: "done" }));
    expect(shape(stream)).toEqual(["c1:0=done", "c1:1=done", "t1=done", "t2=stopped", "t3=stopped"]);
  });

  it("does the same on error", () => {
    const stream = applyTurnEvent(unfinished(), ev("error", { message: "boom" }));
    expect(shape(stream)).toEqual(["c1:0=done", "c1:1=done", "t1=done", "t2=stopped", "t3=stopped"]);
  });

  it("does the same on a stop, and keeps order, text and the id", () => {
    const before = unfinished();
    const stopped = finishTurnStream(before);
    expect(shape(stopped)).toEqual(["c1:0=done", "c1:1=done", "t1=done", "t2=stopped", "t3=stopped"]);
    expect(stopped.lastSeq).toBe(before.lastSeq);
    expect(finishTurnStream(stopped)).toBe(stopped);
  });
});
