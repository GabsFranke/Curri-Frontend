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

describe("the live thinking text", () => {
  const rowWithReasoning = (metadata: Record<string, unknown>) => ({
    id: "t1",
    role: "TOOL_CALL",
    content: "",
    timestamp: "2026-11-02T10:00:01Z",
    agent_type: null,
    metadata: { tool_name: "read_file", ...metadata },
  });

  it("gathers the thinking deltas of a frame into one store update", async () => {
    await startRun();
    const updates = jest.fn();
    const unsubscribe = useChatStore.subscribe(updates);

    act(() => {
      latest().send({ event: "reasoning", data: { text: "Let me " } });
      latest().send({ event: "reasoning", data: { text: "think" } });
    });
    expect(updates).not.toHaveBeenCalled();
    await nextFrame();
    unsubscribe();

    expect(updates).toHaveBeenCalledTimes(1);
    expect(session().liveReasoning).toBe("Let me think");
  });

  it("flushes the waiting deltas before a row is handled, then clears when the row holds the thinking", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "reasoning", data: { text: "Weighing it" } });
      latest().send({ event: "message", data: rowWithReasoning({ reasoning: "Weighing it", reasoning_seconds: 2 }) });
    });
    expect(session().liveReasoning).toBe("");
    await nextFrame();
    expect(session().liveReasoning).toBe("");
  });

  it("keeps the thinking when a row without it arrives", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "reasoning", data: { text: "Still going" } });
      latest().send({ event: "message", data: rowWithReasoning({}) });
    });

    expect(session().liveReasoning).toBe("Still going");
  });

  it("keeps Curri's thinking when a started Curri's row arrives", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "reasoning", data: { text: "Mine" } });
      latest().send({ event: "message", data: rowWithReasoning({ reasoning: "Theirs", parent_tool_call_id: "c1" }) });
    });

    expect(session().liveReasoning).toBe("Mine");
  });

  it("clears on end", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "reasoning", data: { text: "Almost" } });
    });
    await nextFrame();
    expect(session().liveReasoning).toBe("Almost");

    act(() => {
      latest().send({ event: "end", data: {} });
    });
    expect(session().liveReasoning).toBe("");
  });

  it("clears on error and drops the deltas still waiting", async () => {
    await startRun();

    act(() => {
      latest().send({ event: "reasoning", data: { text: "Almost" } });
    });
    await nextFrame();
    act(() => {
      latest().send({ event: "reasoning", data: { text: " more" } });
      latest().send({ event: "error", data: { message: "Boom" } });
    });
    await nextFrame();

    expect(session().liveReasoning).toBe("");
  });
});
