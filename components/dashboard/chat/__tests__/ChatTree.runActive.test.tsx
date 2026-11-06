/**
 * The server refuses a new run when the chat already has one (another tab or device): the 409
 * CHAT_RUN_ACTIVE. The typed text goes back to the input, the server's words show as the notice,
 * and the running task is joined so the user watches it.
 */

import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SessionProvider } from "../contexts/SessionProvider";
import ChatInterface from "../ChatInterface";
import { ApiError } from "@/lib/api/client";
import { getActiveTaskForSession, getTaskStatus } from "@/lib/api";
import { useChatStore } from "@/store/chatStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatContextStore } from "@/store/chatContextStore";

const mockCreateTask = jest.fn();
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({
    user: { sub: "user-1" },
    isAuthLoading: false,
    authError: null,
    createTask: mockCreateTask,
    cancelTask: jest.fn(),
  }),
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  createStreamTicket: jest.fn().mockResolvedValue("ticket-1"),
  getTaskStatus: jest.fn(),
  getActiveTaskForSession: jest.fn(),
}));
jest.mock("@/lib/api/agent", () => ({
  ...jest.requireActual("@/lib/api/agent"),
  getSessionTodos: jest.fn().mockResolvedValue([]),
}));
jest.mock("swr", () => ({ __esModule: true, default: () => ({ data: [] }), mutate: jest.fn(), useSWRConfig: () => ({ cache: new Map() }) }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/dashboard/jobs-for-you",
  useSearchParams: () => new URLSearchParams(),
}));
const mockSessionList = { sessions: [] as never[], isLoading: false, error: null, mutate: jest.fn(), isValidating: false };
jest.mock("@/hooks/useSession", () => ({ useSession: () => mockSessionList }));

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = jest.fn();
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
}

const SERVER_WORDS = "Curri is still working on this chat.";
const refusal = () => new ApiError(SERVER_WORDS, 409, { message: { message: SERVER_WORDS, code: "CHAT_RUN_ACTIVE" } });

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeAll(() => {
  (global as unknown as { EventSource: typeof FakeEventSource }).EventSource = FakeEventSource;
  (global as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  FakeEventSource.instances = [];
  mockCreateTask.mockReset();
  (getActiveTaskForSession as jest.Mock).mockReset().mockResolvedValue(null);
  (getTaskStatus as jest.Mock).mockReset().mockResolvedValue({ status: "running", canReconnect: true });
  useChatStore.setState({ sessions: {} });
  useChatSessionStore.setState({ activeSessionIds: [], focusedSessionId: null, initialMessageForSession: {} });
  localStorage.clear();
  useChatContextStore.getState().reset();
});

jest.setTimeout(20_000);

async function sendHello() {
  useChatStore.getState().createNewSession("s1", "fast");
  render(
    <ThemeProvider theme={createAppTheme()}>
      <SessionProvider sessionId="s1">
        <ChatInterface isVisible initialMessage={null} onInitialMessageConsumed={() => {}} />
      </SessionProvider>
    </ThemeProvider>
  );
  await act(async () => {
    await nextTask();
  });
  const input = screen.getByLabelText("Message Curri");
  fireEvent.change(input, { target: { value: "Hello Curri" } });
  await act(async () => {
    fireEvent.keyDown(input, { key: "Enter" });
    await nextTask();
    await nextTask();
  });
  return screen.getByLabelText("Message Curri") as HTMLInputElement;
}

describe("a message the server refused because the chat already has a run", () => {
  it("keeps the typed text in the input, takes its bubble back, and shows the server's words", async () => {
    mockCreateTask.mockRejectedValue(refusal());

    const input = await sendHello();

    expect(input).toHaveValue("Hello Curri");
    expect(screen.queryByText("Hello Curri", { selector: "p, div, span" })).not.toBeInTheDocument();
    expect(useChatStore.getState().sessions["s1"].messages).toEqual([]);
    expect(screen.getByText(SERVER_WORDS)).toBeInTheDocument();
    expect(useChatStore.getState().sessions["s1"].streamState).toBe("idle");
  });

  it("puts back the chips the refused message carried, the CV and a job", async () => {
    mockCreateTask.mockRejectedValue(refusal());
    useChatContextStore.getState().addCvToContext({ id: "cv-1", cv_name: "Backend CV" } as never);
    useChatContextStore.getState().addJobToContext({ jobTitle: "Staff Engineer", jobDescription: "Build things" });

    await sendHello();

    expect(mockCreateTask.mock.calls[0][0].context.items).toHaveLength(2);
    expect(useChatContextStore.getState().items.map((item) => item.label)).toEqual(["Backend CV", "Staff Engineer"]);
    expect(screen.getAllByTestId("chat-context-chip")).toHaveLength(2);
  });

  it("joins the running task, and the server's words stay on screen", async () => {
    mockCreateTask.mockRejectedValue(refusal());
    // The first look is the chat's own, on mount: nothing runs yet. The second is after the refusal.
    (getActiveTaskForSession as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ taskId: "task-9", sessionId: "s1", status: "running", canReconnect: true });

    await sendHello();
    await act(async () => {
      await nextTask();
    });

    expect(getActiveTaskForSession).toHaveBeenCalledWith("s1");
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.instances[0].url).toContain("/agent/tasks/task-9/stream/");
    await act(async () => {
      FakeEventSource.instances[0].onopen?.();
      await nextTask();
    });
    expect(useChatStore.getState().sessions["s1"].streamState).toBe("streaming");
    expect(screen.getByText(SERVER_WORDS)).toBeInTheDocument();
    expect(screen.getByLabelText("Message Curri")).toHaveValue("Hello Curri");
  });

  it("does not treat any other failure as a refusal", async () => {
    mockCreateTask.mockRejectedValue(new ApiError("Boom", 500, { message: "Boom" }));

    await sendHello();

    expect(FakeEventSource.instances).toHaveLength(0);
    expect(useChatStore.getState().sessions["s1"].streamState).toBe("error");
    expect(screen.queryByText(SERVER_WORDS)).not.toBeInTheDocument();
  });
});
