/**
 * The chat's Stop button calls `stopStreaming`, which aborts the run and
 * cancels its task on the backend (POST agent/tasks/:taskId/cancel).
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { useChatStore } from "@/store/chatStore";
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

class FakeEventSource {
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = jest.fn();
  constructor(public url: string) {}
}

beforeAll(() => {
  (global as unknown as { EventSource: typeof FakeEventSource }).EventSource = FakeEventSource;
});

describe("useStreamingAgent stopStreaming", () => {
  it("cancels the running task", async () => {
    mockCreateTask.mockResolvedValue({ taskId: "task-7" });
    mockCancelTask.mockResolvedValue(undefined);
    useChatStore.getState().createNewSession("session-1", "auto", "fast");

    const { result } = renderHook(() => useStreamingAgent("session-1"));

    await act(async () => {
      await result.current.streamAgent({ message: "Tailor my CV" } as never);
    });
    await waitFor(() => expect(useChatStore.getState().sessions["session-1"].streamState).toBe("streaming"));

    await act(async () => {
      await result.current.stopStreaming();
    });

    expect(mockCancelTask).toHaveBeenCalledWith("task-7");
    expect(useChatStore.getState().sessions["session-1"].streamState).toBe("closed");
  });

  it("clears the offline notice of a run waiting for the network", async () => {
    mockCreateTask.mockResolvedValue({ taskId: "task-8" });
    mockCancelTask.mockResolvedValue(undefined);
    useChatStore.getState().createNewSession("session-2", "auto", "fast");

    const { result } = renderHook(() => useStreamingAgent("session-2"));

    await act(async () => {
      await result.current.streamAgent({ message: "Tailor my CV" } as never);
    });
    await waitFor(() => expect(useChatStore.getState().sessions["session-2"].streamState).toBe("streaming"));
    act(() =>
      useChatStore.getState().updateSessionState("session-2", {
        streamState: "disconnected",
        streamNotice: "Connection lost. Waiting for network to reconnect...",
      })
    );

    await act(async () => {
      await result.current.stopStreaming();
    });

    expect(useChatStore.getState().sessions["session-2"].streamState).toBe("closed");
    expect(useChatStore.getState().sessions["session-2"].streamNotice).toBe("");
  });
});
