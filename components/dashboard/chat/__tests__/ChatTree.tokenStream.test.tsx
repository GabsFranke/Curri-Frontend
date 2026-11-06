/**
 * Curri's reply streams as many small `token` events. A browser can deliver a
 * whole network chunk of them in one task, with a microtask checkpoint (so a
 * React render) between events. The real chat tree must take that without
 * React's "Maximum update depth exceeded": every sync commit in one task that
 * leaves a Default-lane update pending counts as a nested update, and a MUI
 * TextField (the composer) leaves one on every re-render.
 */

import React from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SessionProvider } from "../contexts/SessionProvider";
import ChatInterface from "../ChatInterface";
import ChatWindowManager from "../ChatWindowManager";
import DashboardTopBar from "@/components/dashboard/shell/DashboardTopBar";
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
const mockRouter = { push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() };
jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => "/dashboard/jobs-for-you",
  useSearchParams: () => new URLSearchParams(),
}));
const mockSessionList = { sessions: [] as never[], isLoading: false, error: null, mutate: jest.fn(), isValidating: false };
jest.mock("@/hooks/useSession", () => ({ useSession: () => mockSessionList }));
jest.mock("@/components/common/UserProfileMenu", () => function UserProfileMenu() {
  return <button type="button">Account</button>;
});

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

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
/** The microtask checkpoint a browser runs after each event handler: React renders what the event scheduled. */
const checkpoint = async () => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

const row = (id: string, role: string, extra: Record<string, unknown> = {}) => ({
  id,
  role,
  content: "",
  timestamp: "2026-11-02T10:00:00Z",
  agent_type: null,
  metadata: null,
  ...extra,
});
const todo = (id: string, status: string) => ({ id, content: `step ${id}`, status, activeForm: `doing ${id}` });
const words = Array.from({ length: 200 }, (_, i) => `word${i} `);

// 200 tokens each in its own task render the whole chat 200 times: about 3.5 s alone, more under a full run
jest.setTimeout(30_000);

beforeAll(() => {
  (global as unknown as { EventSource: typeof FakeEventSource }).EventSource = FakeEventSource;
  // jsdom has no layout observers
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

const theme = createAppTheme();
const session = (sid: string) => useChatStore.getState().sessions[sid];

/** Runs `body` the way a browser delivers events (outside act), and returns what React reported. */
async function asBrowser(body: () => Promise<void>) {
  const errors: string[] = [];
  const errorSpy = jest.spyOn(console, "error").mockImplementation((...args) => {
    errors.push(args.map(String).join(" "));
  });
  const onWindowError = (e: ErrorEvent) => {
    errors.push(String(e.error));
    e.preventDefault();
  };
  window.addEventListener("error", onWindowError);
  const env = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previousEnv = env.IS_REACT_ACT_ENVIRONMENT;
  env.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await body();
  } finally {
    env.IS_REACT_ACT_ENVIRONMENT = previousEnv;
    window.removeEventListener("error", onWindowError);
    errorSpy.mockRestore();
  }
  return errors;
}

/** The backend's order: a plan, ~200 tokens, then the AGENT row and the end. `between` sets how events are spaced. */
async function runReply(sid: string, between: () => Promise<void>) {
  const es = FakeEventSource.instances[0];
  es.onopen?.();
  es.send({ event: "message", data: row("t1", "TOOL_CALL", { metadata: { tool_name: "write_todos", tool_call_id: "c1", user_facing_msg: "Planning" } }) });
  await between();
  act(() => useChatStore.getState().updateTodosFromApi(sid, [todo("1", "in_progress"), todo("2", "pending")] as never));
  es.send({ event: "message", data: row("r1", "TOOL_RESULT", { metadata: { tool_name: "write_todos", tool_call_id: "c1" } }) });
  await between();
  for (const word of words) {
    es.send({ event: "token", data: { text: word } });
    await between();
  }
  await nextFrame();
  expect(session(sid).streamingMessage).toBe(words.join(""));
  es.send({ event: "message", data: row("a1", "AGENT", { content: words.join("") }) });
  await between();
  es.send({ event: "end", data: { status: "completed" } });
  await between();
  await nextFrame();
  await nextTask();
}

const depthErrors = (errors: string[]) => errors.filter((m) => m.includes("Maximum update depth exceeded"));

async function settle() {
  await act(async () => {
    await nextTask();
    await nextTask();
  });
  expect(FakeEventSource.instances.length).toBeGreaterThan(0);
}

const chatOnly = () => {
  useChatStore.getState().createNewSession("s1", "fast");
  render(
    <ThemeProvider theme={theme}>
      <SessionProvider sessionId="s1">
        <ChatInterface isVisible initialMessage={{ payload: { user_message: "Go" } as never }} onInitialMessageConsumed={() => {}} />
      </SessionProvider>
    </ThemeProvider>
  );
  return "s1";
};

const manager = () => {
  const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction({ user_message: "Go" } as never);
  render(
    <ThemeProvider theme={theme}>
      <DashboardTopBar compact={false} />
      <ChatWindowManager />
    </ThemeProvider>
  );
  return sessionId;
};

const managerWithOtherChatShown = () => {
  const sessionId = manager();
  act(() => {
    useChatStore.getState().createNewSession("s2", "fast");
    useChatSessionStore.getState().openSession("s2");
  });
  return sessionId;
};

describe("the chat tree under a token stream", () => {
  describe.each([
    ["SessionProvider + ChatInterface", chatOnly],
    ["ChatWindowManager + top bar", manager],
    ["ChatWindowManager, the run in a background chat", managerWithOtherChatShown],
  ])("%s", (_name, mount) => {
    it("takes 200 tokens delivered back to back in one task, then the AGENT row and the end", async () => {
      const sid = mount();
      await settle();

      const errors = await asBrowser(() => runReply(sid, checkpoint));

      expect(depthErrors(errors)).toEqual([]);
      expect(session(sid).streamState).toBe("closed");
      expect(session(sid).streamingMessage).toBe("");
      expect(session(sid).messages.filter((m) => m.role === "AGENT")).toHaveLength(1);
    });

    it("takes 200 tokens each in its own task", async () => {
      const sid = mount();
      await settle();

      const errors = await asBrowser(() => runReply(sid, nextTask));

      expect(depthErrors(errors)).toEqual([]);
      expect(session(sid).streamState).toBe("closed");
    });
  });

  it("drops tokens still waiting for the next frame when the run is stopped", async () => {
    const sid = chatOnly();
    await settle();

    await asBrowser(async () => {
      const es = FakeEventSource.instances[0];
      es.onopen?.();
      es.send({ event: "token", data: { text: "half a sent" } });
      await checkpoint();
      useChatStore.getState().stopStream(sid);
      await nextFrame();
    });

    expect(session(sid).streamingMessage).toBe("");
    expect(session(sid).streamState).toBe("closed");
  });
});
