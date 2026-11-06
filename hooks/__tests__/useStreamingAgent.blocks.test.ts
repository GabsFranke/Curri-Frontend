/**
 * The block events feed the session's element list (turnStream) in order, once per frame, by SSE id;
 * a reconnect asks the server only for what came after the last one applied.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { useChatStore } from "@/store/chatStore";
import { getTaskStatus } from "@/lib/api";
import { useStreamingAgent } from "../useStreamingAgent";

const mockCreateTask = jest.fn();
const mockCancelTask = jest.fn();
jest.mock("../useApiClient", () => ({
  useApiClient: () => ({ createTask: mockCreateTask, cancelTask: mockCancelTask }),
}));
jest.mock("@/lib/api", () => ({
  createStreamTicket: jest.fn().mockResolvedValue("ticket-1"),
  getTaskStatus: jest.fn(),
}));
jest.mock("swr", () => ({ mutate: jest.fn() }));
jest.mock("../useNetworkStatus", () => ({ waitForOnline: jest.fn().mockResolvedValue(undefined) }));

const mockGetTaskStatus = getTaskStatus as jest.Mock;

class FakeEventSource {
  static OPEN = 1;
  static instances: FakeEventSource[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = jest.fn();
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
  send(id: number | null, event: string, data: unknown) {
    this.onmessage?.({ data: JSON.stringify({ event, data }), lastEventId: id === null ? "" : String(id) } as MessageEvent);
  }
}

const session = () => useChatStore.getState().sessions["s1"];
const latest = () => FakeEventSource.instances[FakeEventSource.instances.length - 1];
const nextFrame = () => act(async () => void (await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))));
const shape = () => session().turnStream.elements.map((e) => `${e.key}=${e.state}`);

const CURRI = { name: "Curri", parentToolCallId: null };

beforeAll(() => {
  (global as unknown as { EventSource: typeof FakeEventSource }).EventSource = FakeEventSource;
});

beforeEach(() => {
  jest.useRealTimers();
  FakeEventSource.instances = [];
  mockCreateTask.mockReset().mockResolvedValue({ taskId: "task-1" });
  mockCancelTask.mockReset().mockResolvedValue(undefined);
  mockGetTaskStatus.mockReset().mockResolvedValue({ canReconnect: true, status: "running" });
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
});

async function startRun() {
  const hook = renderHook(() => useStreamingAgent("s1"));
  await act(async () => {
    await hook.result.current.streamAgent({ user_message: "Go" } as never);
  });
  return hook;
}

describe("block events", () => {
  it("reach the store in order, batched per frame, next to the token handling", async () => {
    await startRun();
    expect(session().turnStream.elements).toEqual([]);

    act(() => {
      latest().send(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI });
      latest().send(2, "block_delta", { key: "c1:0", text: "Hel" });
      latest().send(3, "token", { text: "Hel" });
      latest().send(4, "block_delta", { key: "c1:0", text: "lo" });
      latest().send(5, "token", { text: "lo" });
    });
    // Nothing is applied before the frame.
    expect(session().turnStream.elements).toEqual([]);
    await nextFrame();

    expect(shape()).toEqual(["c1:0=streaming"]);
    expect(session().turnStream.elements[0].text).toBe("Hello");
    expect(session().turnStream.lastSeq).toBe(5);
    expect(session().streamingMessage).toBe("Hello");
  });

  it("apply a saved row at once and finalize the list at the end", async () => {
    await startRun();
    act(() => {
      latest().send(1, "block_start", { key: "toolu_1", callId: "c1", blockIndex: 0, kind: "tool_call", agent: CURRI, toolName: "ls" });
      latest().send(2, "block_end", { key: "toolu_1", input: {} });
      latest().send(3, "message", {
        id: "tc1",
        role: "TOOL_CALL",
        content: "ls",
        timestamp: "2026-11-03T10:00:00Z",
        agent_type: null,
        metadata: { call_id: "c1", key: "toolu_1", tool_name: "ls" },
      });
    });
    // The saved row is not left waiting for the frame.
    expect(shape()).toEqual(["toolu_1=running"]);
    expect(session().turnStream.elements[0].row?.id).toBe("tc1");

    act(() => latest().send(4, "end", { status: "done" }));
    expect(shape()).toEqual(["toolu_1=stopped"]);
    expect(session().streamState).toBe("closed");
  });

  it("ignore a replayed id and a ping", async () => {
    await startRun();
    act(() => {
      latest().send(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI });
      latest().send(2, "block_delta", { key: "c1:0", text: "A" });
      latest().send(2, "block_delta", { key: "c1:0", text: "A" });
      latest().send(3, "ping", {});
    });
    await nextFrame();

    expect(session().turnStream.elements[0].text).toBe("A");
    expect(session().turnStream.lastSeq).toBe(2);
  });

  it("start from an empty list when a new run starts", async () => {
    const { result } = await startRun();
    act(() => latest().send(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI }));
    await nextFrame();
    expect(shape()).toEqual(["c1:0=streaming"]);

    mockCreateTask.mockResolvedValue({ taskId: "task-2" });
    await act(async () => {
      await result.current.streamAgent({ user_message: "Again" } as never);
    });
    expect(session().turnStream).toEqual({ lastSeq: 0, elements: [] });
  });

  it("are finalized when the run is stopped", async () => {
    const { result } = await startRun();
    act(() => latest().send(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: CURRI }));
    await nextFrame();
    expect(shape()).toEqual(["c1:0=streaming"]);

    await act(async () => {
      await result.current.stopStreaming();
    });
    expect(shape()).toEqual(["c1:0=done"]);
  });
});

describe("reconnecting", () => {
  it("opens the first stream without `after`, and the reconnect with the last id applied", async () => {
    await startRun();
    expect(latest().url).not.toContain("after=");

    act(() => {
      latest().send(1, "block_start", { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: CURRI });
      latest().send(2, "block_delta", { key: "c1:0", text: "A" });
      latest().send(3, "token", { text: "A" });
    });
    // The drop comes before the frame: the received events still count.
    await act(async () => latest().onerror?.(new Event("error")));
    await waitFor(() => expect(FakeEventSource.instances).toHaveLength(2), { timeout: 3000 });

    expect(latest().url).toMatch(/\/api\/v1\/agent\/tasks\/task-1\/stream\/ticket-1\?after=3$/);
    expect(session().turnStream.lastSeq).toBe(3);

    // The server replays from there: an event it re-sent from before is ignored, a newer one is applied.
    await act(async () => latest().onopen?.());
    act(() => {
      latest().send(3, "block_delta", { key: "c1:0", text: "A" });
      latest().send(4, "block_delta", { key: "c1:0", text: "B" });
    });
    await nextFrame();
    expect(session().turnStream.elements[0].text).toBe("AB");
  });

  it("rejoins a task after a reload with no `after`", async () => {
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      void result.current.reconnectToTask("task-9");
    });
    await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));

    expect(latest().url).toMatch(/\/stream\/ticket-1$/);
  });
});
