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
  useChatStore.getState().createNewSession("s1", "auto", "fast");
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

    // The finished run keeps Curri's text only.
    act(() => latest().send({ event: "end", data: { status: "done" } }));
    expect(session().messages.map((message) => message.content)).toEqual(["Reading the posting"]);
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
