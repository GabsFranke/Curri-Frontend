/**
 * The stream's failure paths: Stop while the task is being created, a
 * reconnect that fails, a reconnected stream that drops again, and the
 * notice about a dropped connection, which is never Curri's text.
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
  getAuthToken: jest.fn().mockResolvedValue("token"),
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
  send(event: unknown) {
    this.onmessage?.({ data: JSON.stringify(event) } as MessageEvent);
  }
}

const session = () => useChatStore.getState().sessions["s1"];
const latest = () => FakeEventSource.instances[FakeEventSource.instances.length - 1];

beforeAll(() => {
  (global as unknown as { EventSource: typeof FakeEventSource }).EventSource = FakeEventSource;
});

beforeEach(() => {
  jest.useRealTimers();
  FakeEventSource.instances = [];
  mockCreateTask.mockReset();
  mockCancelTask.mockReset().mockResolvedValue(undefined);
  mockGetTaskStatus.mockReset();
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
});

describe("Stop while connecting", () => {
  it("cancels the task once it exists, and opens no stream", async () => {
    let resolveTask: (value: { taskId: string }) => void = () => {};
    mockCreateTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)));
    const { result } = renderHook(() => useStreamingAgent("s1"));

    let run: Promise<void> = Promise.resolve();
    act(() => {
      run = result.current.streamAgent({ user_message: "Go" } as never);
    });
    expect(session().streamState).toBe("connecting");

    let stopped = false;
    await act(async () => {
      stopped = await result.current.stopStreaming();
    });
    expect(stopped).toBe(true);

    await act(async () => {
      resolveTask({ taskId: "task-1" });
      await run;
    });

    expect(mockCancelTask).toHaveBeenCalledWith("task-1");
    expect(FakeEventSource.instances).toHaveLength(0);
    expect(session().streamState).toBe("closed");
  });

  it("reports nothing stopped when no run is going", async () => {
    const { result } = renderHook(() => useStreamingAgent("s1"));
    let stopped = true;
    await act(async () => {
      stopped = await result.current.stopStreaming();
    });
    expect(stopped).toBe(false);
  });
});

describe("reconnecting", () => {
  it("ends in an error with a notice when the reconnect after a refresh fails", async () => {
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    const { result } = renderHook(() => useStreamingAgent("s1"));

    let reconnect: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      reconnect = result.current.reconnectToTask("task-2");
    });
    await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
    expect(session().streamState).toBe("reconnecting");

    await act(async () => {
      latest().onerror?.(new Event("error"));
      await reconnect;
    });

    expect(session().streamState).toBe("error");
    expect(session().streamNotice).toMatch(/Connection lost/);
    expect(session().streamingMessage).toBe("");
  });

  it("reconnects again when a reconnected stream drops later, and clears the notice once it is back", async () => {
    jest.useFakeTimers();
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    const revalidate = jest.fn().mockResolvedValue(false);
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    const { result } = renderHook(() => useStreamingAgent("s1"));

    await act(async () => {
      void result.current.reconnectToTask("task-3");
      await jest.runOnlyPendingTimersAsync();
    });
    await act(async () => latest().onopen?.());
    expect(session().streamState).toBe("streaming");

    act(() => latest().send({ event: "token", data: { text: "Reading the posting" } }));
    act(() => useChatStore.getState().updateSessionState("s1", { streamNotice: "Connection lost. Waiting for network to reconnect..." }));

    // The stream drops: the wait before the retry reads as reconnecting.
    await act(async () => latest().onerror?.(new Event("error")));
    expect(session().streamState).toBe("reconnecting");

    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(FakeEventSource.instances).toHaveLength(2);
    await act(async () => latest().onopen?.());

    expect(session().streamState).toBe("streaming");
    expect(session().streamNotice).toBe("");
    expect(session().streamingMessage).toBe("Reading the posting");

    // The finished run keeps Curri's text only (the saved list cannot be read here, so the streamed text stays).
    await act(async () => latest().send({ event: "end", data: { status: "done" } }));
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(session().messages.map((message) => message.content)).toEqual(["Reading the posting"]);
    expect(session().streamingMessage).toBe("");
  });

  it("stops retrying once the task has ended, without an error", async () => {
    mockGetTaskStatus.mockResolvedValue({ canReconnect: false, status: "completed" });
    useChatStore.setState((state) => ({ ...state, revalidateMessages: jest.fn().mockResolvedValue(undefined) }));
    const { result } = renderHook(() => useStreamingAgent("s1"));

    let ok = true;
    await act(async () => {
      ok = await result.current.reconnectToTask("task-4");
    });

    expect(ok).toBe(false);
    expect(session().streamState).toBe("idle");
    expect(session().streamNotice).toBe("");
  });
});

describe("UI actions", () => {
  it("hands the actions still in the throttle window to the store when the run ends", async () => {
    mockCreateTask.mockResolvedValue({ taskId: "task-5" });
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    act(() => {
      latest().send({ event: "ui_action", data: { id: "ui-1", type: "FOCUS_CV" } });
      latest().send({ event: "end", data: { status: "done" } });
    });

    expect(session().streamState).toBe("closed");
    expect(session().uiActionQueue.map((action) => action.id)).toEqual(["ui-1"]);
  });
});

describe("the end of a run after a dropped connection", () => {
  const savedRow = (id: string, role: string, content: string) => ({
    id,
    role,
    content,
    timestamp: "2026-11-03T10:00:00Z",
    agent_type: null,
    metadata: null,
  });

  /** Starts a run, streams some text, drops the connection and reconnects. */
  async function runThatDropped() {
    mockCreateTask.mockResolvedValue({ taskId: "task-6" });
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    const hook = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await hook.result.current.streamAgent({ user_message: "Go" } as never);
    });
    act(() => latest().send({ event: "token", data: { text: "...end of the answer" } }));
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });

    await act(async () => latest().onerror?.(new Event("error")));
    await waitFor(() => expect(FakeEventSource.instances).toHaveLength(2), { timeout: 3000 });
    await act(async () => latest().onopen?.());
    return hook;
  }

  it("reads the saved list once, and the saved rows replace the live ones and the streamed copy", async () => {
    const fetchedRows = [
      savedRow("u1", "USER", "Go"),
      savedRow("c1", "TOOL_CALL", "read_file"),
      savedRow("r1", "TOOL_RESULT", "done"),
      savedRow("a1", "AGENT", "The whole answer, ...end of the answer"),
    ];
    const revalidate = jest.fn().mockImplementation(async (sid: string) => {
      useChatStore.getState().setFetchedMessages(sid, fetchedRows as never);
      return true;
    });
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    await runThatDropped();
    // A live row the replay doubled
    act(() => useChatStore.getState().addMessage("s1", savedRow("a1", "AGENT", "The whole answer, ...end of the answer") as never));
    act(() => useChatStore.getState().addMessage("s1", savedRow("a1", "AGENT", "The whole answer, ...end of the answer") as never));

    await act(async () => latest().send({ event: "end", data: { status: "done" } }));

    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledWith("s1");
    expect(session().streamState).toBe("closed");
    expect(session().messages.map((message) => message.id)).toEqual(["u1", "c1", "r1", "a1"]);
    expect(session().streamingMessage).toBe("");
  });

  it("keeps the streamed text on screen until the saved list has arrived", async () => {
    let resolveFetch: (ok: boolean) => void = () => {};
    const revalidate = jest.fn().mockReturnValue(new Promise<boolean>((resolve) => (resolveFetch = resolve)));
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    await runThatDropped();

    await act(async () => latest().send({ event: "end", data: { status: "done" } }));
    expect(session().streamingMessage).toBe("...end of the answer");
    expect(session().messages).toHaveLength(0);

    await act(async () => resolveFetch(true));
    expect(session().streamingMessage).toBe("");
  });

  it("leaves a newer run's text alone when the saved list arrives late", async () => {
    let resolveFetch: (ok: boolean) => void = () => {};
    const revalidate = jest.fn().mockReturnValue(new Promise<boolean>((resolve) => (resolveFetch = resolve)));
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    await runThatDropped();
    await act(async () => latest().send({ event: "end", data: { status: "done" } }));

    act(() => {
      useChatStore.getState().initiateStream("s1");
      useChatStore.getState().updateSessionState("s1", { streamingMessage: "Next run" });
    });
    await act(async () => resolveFetch(true));

    expect(session().streamingMessage).toBe("Next run");
  });

  it("reads no list when the stream never dropped", async () => {
    const revalidate = jest.fn().mockResolvedValue(true);
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    mockCreateTask.mockResolvedValue({ taskId: "task-7" });
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    act(() => latest().send({ event: "end", data: { status: "done" } }));

    expect(revalidate).not.toHaveBeenCalled();
  });

  it("reads the saved list at the end of a run joined again after a reload", async () => {
    const revalidate = jest.fn().mockResolvedValue(true);
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      void result.current.reconnectToTask("task-8");
    });
    await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
    await act(async () => latest().onopen?.());

    await act(async () => latest().send({ event: "end", data: { status: "done" } }));

    expect(revalidate).toHaveBeenCalledTimes(1);
  });

  it("reads no list at the end of the next run", async () => {
    const revalidate = jest.fn().mockResolvedValue(true);
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    const { result } = await runThatDropped();
    await act(async () => latest().send({ event: "end", data: { status: "done" } }));
    expect(revalidate).toHaveBeenCalledTimes(1);

    mockCreateTask.mockResolvedValue({ taskId: "task-9" });
    await act(async () => {
      await result.current.streamAgent({ user_message: "Again" } as never);
    });
    act(() => latest().send({ event: "end", data: { status: "done" } }));

    expect(revalidate).toHaveBeenCalledTimes(1);
  });
});
