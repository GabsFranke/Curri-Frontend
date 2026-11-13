/**
 * Curri's reply streams as tokens, then arrives as an AGENT message row: the
 * streamed text is dropped then, so the end of the run does not add it twice.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { useChatStore } from "@/store/chatStore";
import { useStreamingAgent } from "../useStreamingAgent";

const mockCreateTask = jest.fn();
jest.mock("../useApiClient", () => ({
  useApiClient: () => ({ createTask: mockCreateTask, cancelTask: jest.fn() }),
}));
jest.mock("@/lib/api", () => ({
  createStreamTicket: jest.fn().mockResolvedValue("ticket-1"),
  getTaskStatus: jest.fn(),
}));
jest.mock("swr", () => ({ mutate: jest.fn() }));

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = jest.fn();
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
  send(event: unknown) {
    this.onmessage?.({ data: JSON.stringify(event) } as MessageEvent);
  }
}

const session = () => useChatStore.getState().sessions["s1"];
const latest = () => FakeEventSource.instances[FakeEventSource.instances.length - 1];
/** Tokens reach the store once per animation frame. */
const nextFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

const agentRow = (content: string) => ({
  id: "a1",
  role: "AGENT",
  content,
  timestamp: "2026-11-02T10:00:00Z",
  agent_type: null,
  metadata: null,
});

beforeAll(() => {
  (global as unknown as { EventSource: typeof FakeEventSource }).EventSource = FakeEventSource;
});

beforeEach(() => {
  FakeEventSource.instances = [];
  mockCreateTask.mockReset().mockResolvedValue({ taskId: "task-1" });
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
});

async function startRun() {
  const hook = renderHook(() => useStreamingAgent("s1"));
  await act(async () => {
    await hook.result.current.streamAgent({ user_message: "Go" } as never);
  });
  await waitFor(() => expect(session().streamState).toBe("streaming"));
  return hook;
}

describe("the streamed reply and its AGENT row", () => {
  it("gathers the tokens of a frame into one store update", async () => {
    await startRun();
    const updates = jest.fn();
    const unsubscribe = useChatStore.subscribe(updates);

    act(() => {
      latest().send({ event: "token", data: { text: "Hello " } });
      latest().send({ event: "token", data: { text: "there" } });
    });
    expect(updates).not.toHaveBeenCalled();
    await nextFrame();
    unsubscribe();

    expect(updates).toHaveBeenCalledTimes(1);
    expect(session().streamingMessage).toBe("Hello there");
  });

  it("clears the streamed text when the AGENT row arrives, so the end adds no second copy", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "token", data: { text: "Hello " } });
      latest().send({ event: "token", data: { text: "there" } });
    });
    await nextFrame();
    expect(session().streamingMessage).toBe("Hello there");

    act(() => {
      latest().send({ event: "message", data: agentRow("Hello there") });
    });
    expect(session().streamingMessage).toBe("");
    await nextFrame();
    expect(session().streamingMessage).toBe("");

    act(() => {
      latest().send({ event: "end", data: {} });
    });
    expect(session().messages.filter((m) => m.role === "AGENT")).toHaveLength(1);
  });

  it("keeps the streamed text when a tool row arrives", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "token", data: { text: "Looking" } });
      latest().send({
        event: "message",
        data: {
          id: "t1",
          role: "TOOL_CALL",
          content: "",
          timestamp: "2026-11-02T10:00:01Z",
          agent_type: null,
          metadata: { tool_name: "task", tool_call_id: "c1" },
        },
      });
    });

    expect(session().streamingMessage).toBe("Looking");
  });

  it("keeps the order when the AGENT row follows tokens still waiting for the frame", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "token", data: { text: "Hello there" } });
      latest().send({ event: "message", data: agentRow("Hello there") });
    });
    await nextFrame();

    expect(session().streamingMessage).toBe("");
    expect(session().messages.filter((m) => m.role === "AGENT")).toHaveLength(1);
  });
});

describe("one store write per frame", () => {
  const CURRI = { name: "Curri", parentToolCallId: null };
  const sendWithId = (id: number, event: string, data: unknown) =>
    latest().onmessage?.({ data: JSON.stringify({ event, data }), lastEventId: String(id) } as MessageEvent);

  it("writes the streamed text and the turn's elements in one update", async () => {
    await startRun();
    const updates = jest.fn();
    const unsubscribe = useChatStore.subscribe(updates);

    act(() => {
      sendWithId(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI });
      sendWithId(2, "block_delta", { key: "c1:0", text: "Hel" });
      sendWithId(3, "token", { text: "Hel" });
      sendWithId(4, "block_delta", { key: "c1:0", text: "lo" });
      sendWithId(5, "token", { text: "lo" });
    });
    expect(updates).not.toHaveBeenCalled();
    await nextFrame();
    unsubscribe();

    expect(updates).toHaveBeenCalledTimes(1);
    expect(session().streamingMessage).toBe("Hello");
    expect(session().turnStream.elements[0].text).toBe("Hello");
  });

  it("writes a thinking frame once, and keeps no copy of the thinking text outside the turn's elements", async () => {
    await startRun();
    const updates = jest.fn();
    const unsubscribe = useChatStore.subscribe(updates);

    act(() => {
      sendWithId(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: CURRI });
      sendWithId(2, "block_delta", { key: "c1:0", text: "Let me " });
      sendWithId(3, "reasoning", { text: "Let me " });
      sendWithId(4, "block_delta", { key: "c1:0", text: "think" });
      sendWithId(5, "reasoning", { text: "think" });
    });
    await nextFrame();
    unsubscribe();

    expect(updates).toHaveBeenCalledTimes(1);
    expect(session().turnStream.elements[0].text).toBe("Let me think");
    expect(session()).not.toHaveProperty("liveReasoning");
  });

  it("drops what is gathered when the run fails", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "token", data: { text: "Almost" } });
      latest().send({ event: "error", data: { message: "Boom" } });
    });
    await nextFrame();

    expect(session().streamingMessage).toBe("");
    expect(session().streamNotice).toBe("Boom");
  });
});
