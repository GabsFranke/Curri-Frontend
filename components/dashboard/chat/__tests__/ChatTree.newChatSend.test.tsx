/**
 * A message typed in a new chat: the user's bubble shows at once, and Curri's
 * reply streams in under it, with block events as the backend sends them.
 */

import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SessionProvider } from "../contexts/SessionProvider";
import ChatInterface from "../ChatInterface";
import { useChatStore } from "@/store/chatStore";
import { useChatSessionStore } from "@/store/chatSessionStore";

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
  getActiveTaskForSession: jest.fn().mockResolvedValue(null),
}));
jest.mock("@/lib/api/agent", () => ({ getSessionTodos: jest.fn().mockResolvedValue([]) }));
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
  private seq = 0;
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
  send(event: string, data: unknown) {
    this.seq++;
    this.onmessage?.({ data: JSON.stringify({ event, data }), lastEventId: String(this.seq) } as MessageEvent);
  }
}

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const CURRI = { name: "curri", parentToolCallId: null };
const row = (id: string, role: string, extra: Record<string, unknown> = {}) => ({
  id,
  role,
  content: "",
  timestamp: "2026-11-03T10:00:00Z",
  agent_type: null,
  metadata: null,
  ...extra,
});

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
  mockCreateTask.mockReset().mockResolvedValue({ taskId: "task-1" });
  useChatStore.setState({ sessions: {} });
  useChatSessionStore.setState({ activeSessionIds: [], focusedSessionId: null, initialMessageForSession: {} });
  localStorage.clear();
});

jest.setTimeout(20_000);

it("shows the typed message at once and streams the reply under it", async () => {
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

  expect(screen.getByText("Hello Curri")).toBeInTheDocument();
  expect(FakeEventSource.instances).toHaveLength(1);
  const es = FakeEventSource.instances[0];

  await act(async () => {
    es.onopen?.();
    es.send("block_start", { key: "task-1:1:0", callId: "task-1:1", blockIndex: 0, kind: "thinking", agent: CURRI });
    es.send("reasoning", { text: "The user says hello." });
    es.send("block_delta", { key: "task-1:1:0", text: "The user says hello." });
    await nextFrame();
  });
  expect(screen.getByText("Hello Curri")).toBeInTheDocument();

  await act(async () => {
    es.send("block_end", { key: "task-1:1:0" });
    es.send("block_start", { key: "task-1:1:1", callId: "task-1:1", blockIndex: 1, kind: "text", agent: CURRI });
    for (const word of ["Hi! ", "How ", "can ", "I ", "help?"]) {
      es.send("token", { text: word });
      es.send("block_delta", { key: "task-1:1:1", text: word });
    }
    await nextFrame();
  });
  expect(screen.getByText("Hello Curri")).toBeInTheDocument();
  expect(screen.getByTestId("message-block")).toHaveTextContent("Hi! How can I help?");

  await act(async () => {
    es.send("block_end", { key: "task-1:1:1" });
    es.send(
      "message",
      row("a1", "AGENT", {
        content: "Hi! How can I help?",
        metadata: { call_id: "task-1:1", key: "task-1:1:text", reasoning: "The user says hello.", reasoning_seconds: 1 },
      })
    );
    es.send("end", { status: "completed" });
    await nextFrame();
    await nextTask();
  });

  expect(screen.getByText("Hello Curri")).toBeInTheDocument();
  expect(screen.getAllByTestId("message-block")).toHaveLength(1);
  expect(screen.getByTestId("message-block")).toHaveTextContent("Hi! How can I help?");
});
