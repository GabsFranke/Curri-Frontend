/**
 * The stream's failure paths: Stop while the task is being created, a
 * reconnect that fails, a reconnected stream that drops again, and the
 * notice about a dropped connection, which is never Curri's text.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { useChatStore } from "@/store/chatStore";
import { createStreamTicket, getTaskStatus } from "@/lib/api";
import { useStreamingAgent } from "../useStreamingAgent";

const mockCreateTask = jest.fn();
const mockCancelTask = jest.fn();
jest.mock("../useApiClient", () => ({
  useApiClient: () => ({ createTask: mockCreateTask, cancelTask: mockCancelTask }),
}));
jest.mock("@/lib/api", () => ({
  createStreamTicket: jest.fn(),
  getTaskStatus: jest.fn(),
  chatRunActiveMessage: () => null,
}));
jest.mock("swr", () => ({ mutate: jest.fn() }));
jest.mock("../useNetworkStatus", () => ({ waitForOnline: jest.fn().mockResolvedValue(undefined) }));

const mockGetTaskStatus = getTaskStatus as jest.Mock;
const mockCreateStreamTicket = createStreamTicket as jest.Mock;

class FakeEventSource {
  static OPEN = 1;
  static instances: FakeEventSource[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = jest.fn();
  constructor(
    public url: string,
    public options?: { withCredentials?: boolean }
  ) {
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
  mockCreateStreamTicket.mockReset().mockResolvedValue("ticket-1");
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
});

describe("Stop while connecting", () => {
  it("cancels the task once it exists, and opens no stream", async () => {
    let resolveTask: (value: { taskId: string }) => void = () => {};
    mockCreateTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)));
    const { result } = renderHook(() => useStreamingAgent("s1"));

    let run: Promise<boolean> = Promise.resolve(false);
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

  it.each(["completed", "failed", "cancelled"])(
    "stops retrying once the task has ended (%s), without an error or a notice",
    async (status) => {
      mockGetTaskStatus.mockResolvedValue({ canReconnect: false, status });
      const revalidate = jest.fn().mockResolvedValue(undefined);
      useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
      const { result } = renderHook(() => useStreamingAgent("s1"));

      let ok = true;
      await act(async () => {
        ok = await result.current.reconnectToTask("task-4");
      });

      expect(ok).toBe(false);
      expect(revalidate).toHaveBeenCalledWith("s1");
      expect(session().streamState).toBe("idle");
      expect(session().streamNotice).toBe("");
      expect(mockCreateStreamTicket).not.toHaveBeenCalled();
    }
  );

  it("tells the user a restart stopped the run, reads the saved list, and lets them send again", async () => {
    mockGetTaskStatus.mockResolvedValue({ canReconnect: false, status: "interrupted" });
    const revalidate = jest.fn().mockResolvedValue(undefined);
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    const { result } = renderHook(() => useStreamingAgent("s1"));

    let ok = true;
    await act(async () => {
      ok = await result.current.reconnectToTask("task-4");
    });

    expect(ok).toBe(false);
    expect(revalidate).toHaveBeenCalledWith("s1");
    expect(session().streamState).toBe("interrupted");
    expect(session().streamNotice).toBe(
      "Curri stopped because the server restarted. Your conversation is saved, so send a message to continue."
    );
    expect(FakeEventSource.instances).toHaveLength(0);

    // The next message starts a run and clears the notice.
    mockCreateTask.mockResolvedValue({ taskId: "task-4b" });
    await act(async () => {
      await result.current.streamAgent({ user_message: "Continue" } as never);
    });
    expect(session().streamState).toBe("streaming");
    expect(session().streamNotice).toBe("");
  });

  it("tells the user the same when the restart is found after a dropped stream", async () => {
    jest.useFakeTimers();
    mockCreateTask.mockResolvedValue({ taskId: "task-4c" });
    const revalidate = jest.fn().mockResolvedValue(undefined);
    useChatStore.setState((state) => ({ ...state, revalidateMessages: revalidate }));
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    mockGetTaskStatus.mockResolvedValue({ canReconnect: false, status: "interrupted" });
    await act(async () => latest().onerror?.(new Event("error")));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(revalidate).toHaveBeenCalledWith("s1");
    expect(session().streamState).toBe("interrupted");
    expect(session().streamNotice).toMatch(/server restarted/);
  });
});

describe("the stream ticket", () => {
  it("is asked for before the first connect, and the stream opens with it (not the login token) and with credentials", async () => {
    mockCreateTask.mockResolvedValue({ taskId: "task-t1" });
    mockCreateStreamTicket.mockResolvedValue("tick/et+1");
    const { result } = renderHook(() => useStreamingAgent("s1"));

    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    expect(mockCreateStreamTicket).toHaveBeenCalledTimes(1);
    expect(mockCreateStreamTicket).toHaveBeenCalledWith("task-t1");
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(latest().url.endsWith(`/api/v1/agent/tasks/task-t1/stream/${encodeURIComponent("tick/et+1")}`)).toBe(true);
    expect(latest().options).toEqual({ withCredentials: true });
  });

  it("is asked for again on each reconnect, and each stream opens with its own", async () => {
    jest.useFakeTimers();
    mockCreateTask.mockResolvedValue({ taskId: "task-t2" });
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    mockCreateStreamTicket.mockResolvedValueOnce("ticket-first").mockResolvedValueOnce("ticket-second");
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });
    expect(latest().url).toContain("/stream/ticket-first");

    await act(async () => latest().onerror?.(new Event("error")));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });

    expect(mockCreateStreamTicket).toHaveBeenCalledTimes(2);
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(latest().url).toContain("/api/v1/agent/tasks/task-t2/stream/ticket-second");
    expect(latest().url).not.toContain("ticket-first");
    expect(latest().options).toEqual({ withCredentials: true });
  });

  it("keeps the replay position in the URL of a reconnect, after the ticket", async () => {
    jest.useFakeTimers();
    mockCreateTask.mockResolvedValue({ taskId: "task-t3" });
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });
    act(() => useChatStore.getState().updateSessionState("s1", { turnStream: { ...session().turnStream, lastSeq: 4 } }));

    await act(async () => latest().onerror?.(new Event("error")));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });

    expect(latest().url).toMatch(/\/stream\/ticket-1\?after=4$/);
  });

  it("is asked for when a run is joined again after a reload, and that stream opens with credentials", async () => {
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      void result.current.reconnectToTask("task-t4");
    });
    await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));

    expect(mockCreateStreamTicket).toHaveBeenCalledWith("task-t4");
    expect(latest().url).toContain("/api/v1/agent/tasks/task-t4/stream/ticket-1");
    expect(latest().options).toEqual({ withCredentials: true });
  });

  it("fails the first connect like a token failure did: an error with a notice, and no stream", async () => {
    mockCreateTask.mockResolvedValue({ taskId: "task-t5" });
    mockCreateStreamTicket.mockRejectedValue(new Error("ticket refused"));
    const { result } = renderHook(() => useStreamingAgent("s1"));

    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    expect(FakeEventSource.instances).toHaveLength(0);
    expect(session().streamState).toBe("error");
    expect(session().streamNotice).toMatch(/Failed to connect to the server/);
  });

  it("counts a failed ticket on a reconnect as a failed attempt, and the next attempt can still succeed", async () => {
    jest.useFakeTimers();
    mockCreateTask.mockResolvedValue({ taskId: "task-t6" });
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    mockCreateStreamTicket
      .mockResolvedValueOnce("ticket-first")
      .mockRejectedValueOnce(new Error("ticket refused"))
      .mockResolvedValueOnce("ticket-third");
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    await act(async () => latest().onerror?.(new Event("error")));
    // Attempt 1 (after 1 s): the ticket fails, no stream opens.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(mockCreateStreamTicket).toHaveBeenCalledTimes(2);
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(session().streamState).toBe("reconnecting");

    // Attempt 2 (after 2 s more): a new ticket, and the stream is back.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(latest().url).toContain("/stream/ticket-third");
  });

  it("ends in the reconnect error when every ticket fails", async () => {
    jest.useFakeTimers();
    mockCreateTask.mockResolvedValue({ taskId: "task-t7" });
    mockGetTaskStatus.mockResolvedValue({ canReconnect: true, status: "running" });
    mockCreateStreamTicket.mockResolvedValueOnce("ticket-first").mockRejectedValue(new Error("ticket refused"));
    useChatStore.setState((state) => ({ ...state, revalidateMessages: jest.fn().mockResolvedValue(undefined) }));
    const { result } = renderHook(() => useStreamingAgent("s1"));
    await act(async () => {
      await result.current.streamAgent({ user_message: "Go" } as never);
    });

    await act(async () => latest().onerror?.(new Event("error")));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000 + 2000 + 4000);
    });

    expect(mockCreateStreamTicket).toHaveBeenCalledTimes(4);
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(session().streamState).toBe("error");
    expect(session().streamNotice).toMatch(/Connection lost/);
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
