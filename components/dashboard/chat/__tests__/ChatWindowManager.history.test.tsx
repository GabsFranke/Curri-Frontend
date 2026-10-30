import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore, type StreamingAgentState } from "@/store/chatStore";
import ChatWindowManager from "../ChatWindowManager";

jest.mock("@/hooks/useSession", () => ({
  useSession: () => ({
    sessions: [
      { id: "a", titlePreview: "Tailor my CV for Beta", lastActivity: "2026-10-29T09:00:00Z" },
      { id: "b", titlePreview: "Write a cover letter", lastActivity: "2026-10-29T08:00:00Z" },
      { id: "c", titlePreview: "Import my LinkedIn PDF", lastActivity: "2026-10-20T08:00:00Z" },
    ],
    isLoading: false,
    error: null,
    mutate: jest.fn(),
    isValidating: false,
  }),
}));
const mockGetActiveTask = jest.fn();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  getActiveTaskForSession: (sessionId: string) => mockGetActiveTask(sessionId),
}));
// Each chat's provider and interface stand in as a marker: mounted, and shown or hidden.
jest.mock("../contexts/SessionProvider", () => ({
  SessionProvider: ({ sessionId, children }: { sessionId: string; children: React.ReactNode }) => (
    <div data-testid="mounted-chat" data-session={sessionId}>
      {children}
    </div>
  ),
}));
jest.mock("../ChatInterface", () => ({
  __esModule: true,
  default: ({ isVisible }: { isVisible: boolean }) => <div data-testid="chat-view" data-visible={String(isVisible)} />,
}));

const onHistoryClose = jest.fn();

const renderManager = (historyOpen = true) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatWindowManager historyOpen={historyOpen} onHistoryClose={onHistoryClose} />
    </ThemeProvider>
  );

const open = (states: Record<string, StreamingAgentState>, focused: string) => {
  useChatSessionStore.setState({ activeSessionIds: Object.keys(states), focusedSessionId: focused, initialMessageForSession: {} });
  for (const [id, streamState] of Object.entries(states)) {
    useChatStore.getState().createNewSession(id, "auto", "fast");
    useChatStore.getState().updateSessionState(id, { streamState });
  }
};

const mounted = () => screen.queryAllByTestId("mounted-chat").map((chat) => chat.getAttribute("data-session"));
const history = () => screen.getByRole("region", { name: "Chat history" });

beforeEach(() => {
  onHistoryClose.mockClear();
  mockGetActiveTask.mockReset();
  mockGetActiveTask.mockResolvedValue(null);
  useChatStore.setState({ sessions: {} });
});

describe("ChatWindowManager history", () => {
  it("lists the open chats with a dot for a running one, then the earlier ones", () => {
    open({ a: "idle", b: "streaming" }, "a");
    renderManager();

    const openChats = within(history()).getByRole("region", { name: "Open chats" });
    const rows = within(openChats).getAllByTestId("history-row");
    expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining("Tailor my CV for Beta"), expect.stringContaining("Write a cover letter")]);
    expect(within(rows[0]).getByRole("button", { name: /^Tailor my CV/ })).toHaveAttribute("aria-current", "true");
    expect(within(rows[1]).getByRole("img", { name: "Running" })).toBeInTheDocument();

    const earlier = within(history()).getByRole("region", { name: "Earlier chats" });
    expect(within(earlier).getAllByTestId("history-row").map((row) => row.textContent)).toEqual([expect.stringContaining("Import my LinkedIn PDF")]);
    // Only open chats close.
    expect(within(earlier).queryByRole("button", { name: /^Close / })).not.toBeInTheDocument();
  });

  it("switches chats and closes History, keeping a background run mounted", () => {
    open({ a: "idle", b: "streaming" }, "a");
    renderManager();
    expect(mounted()).toEqual(["a", "b"]);
    expect(screen.getAllByTestId("chat-view").map((view) => view.getAttribute("data-visible"))).toEqual(["true", "false"]);

    fireEvent.click(within(history()).getByRole("button", { name: /Import my LinkedIn PDF/ }));

    expect(useChatSessionStore.getState().focusedSessionId).toBe("c");
    expect(onHistoryClose).toHaveBeenCalled();
    // The idle chat left goes; the running one carries on, hidden.
    expect(mounted()).toEqual(["b", "c"]);
  });

  it("narrows both lists as you search", () => {
    open({ a: "idle", b: "idle" }, "a");
    renderManager();

    fireEvent.change(within(history()).getByRole("textbox", { name: "Search chats" }), { target: { value: "linkedin" } });

    expect(within(history()).getAllByTestId("history-row").map((row) => row.textContent)).toEqual([expect.stringContaining("Import my LinkedIn PDF")]);
    fireEvent.change(within(history()).getByRole("textbox", { name: "Search chats" }), { target: { value: "zzz" } });
    expect(within(history()).getByText("No chats match.")).toBeInTheDocument();
  });

  it("closes one open chat with its x, asking first when Curri runs in it, and stops the run", () => {
    open({ a: "idle", b: "streaming" }, "a");
    const controller = useChatStore.getState().initiateStream("b");
    renderManager();

    fireEvent.click(within(history()).getByRole("button", { name: "Close Write a cover letter" }));
    const confirm = within(history()).getByRole("group", { name: "Close this chat?" });
    expect(useChatSessionStore.getState().activeSessionIds).toEqual(["a", "b"]);

    fireEvent.click(within(confirm).getByRole("button", { name: "Close" }));

    expect(useChatSessionStore.getState().activeSessionIds).toEqual(["a"]);
    expect(controller.signal.aborted).toBe(true);
  });

  it("closes an idle chat at once, and Keep leaves a running one open", () => {
    open({ a: "idle", b: "streaming" }, "b");
    renderManager();

    fireEvent.click(within(history()).getByRole("button", { name: "Close Write a cover letter" }));
    fireEvent.click(within(history()).getByRole("button", { name: "Keep" }));
    expect(useChatSessionStore.getState().activeSessionIds).toEqual(["a", "b"]);

    fireEvent.click(within(history()).getByRole("button", { name: "Close Tailor my CV for Beta" }));
    expect(useChatSessionStore.getState().activeSessionIds).toEqual(["b"]);
  });

  it("keeps focus out of the chat while History is open", () => {
    open({ a: "idle" }, "a");
    const { unmount } = renderManager(true);
    expect(screen.getByTestId("chat-sessions")).toHaveAttribute("inert");
    unmount();

    renderManager(false);
    expect(screen.getByTestId("chat-sessions")).not.toHaveAttribute("inert");
  });

  it("mounts the open chats whose run still goes on after a refresh, so they reconnect", async () => {
    open({ a: "idle", b: "idle", c: "idle" }, "a");
    mockGetActiveTask.mockImplementation(async (id: string) => (id === "b" ? { taskId: "t-b", canReconnect: true } : null));
    renderManager(false);

    await waitFor(() => expect(mounted()).toEqual(["a", "b"]));
    expect(mockGetActiveTask).not.toHaveBeenCalledWith("a");

    // Once its stream has started, it stays mounted while it runs, and goes when done.
    act(() => useChatStore.getState().updateSessionState("b", { streamState: "streaming" }));
    expect(mounted()).toEqual(["a", "b"]);
    act(() => useChatStore.getState().updateSessionState("b", { streamState: "closed" }));
    expect(mounted()).toEqual(["a"]);
  });

  it("keeps a finished background chat mounted until its last UI actions are applied", () => {
    open({ a: "idle", b: "closed" }, "a");
    act(() => useChatStore.getState().enqueueUiAction("b", { id: "ui-1", type: "FOCUS_CV" } as never));
    renderManager(false);
    expect(mounted()).toEqual(["a", "b"]);

    act(() => useChatStore.getState().dequeueUiAction("b"));
    expect(mounted()).toEqual(["a"]);
  });

  it("asks before Close all, in place, and Keep changes nothing", () => {
    open({ a: "idle", b: "streaming" }, "a");
    renderManager();

    fireEvent.click(within(history()).getByRole("button", { name: "Close all" }));
    const confirm = within(history()).getByRole("group", { name: "Close all chats?" });
    expect(confirm).toHaveTextContent("chats still running stop");

    fireEvent.click(within(confirm).getByRole("button", { name: "Keep" }));
    expect(within(history()).queryByRole("group", { name: "Close all chats?" })).not.toBeInTheDocument();
    expect(useChatSessionStore.getState().activeSessionIds).toEqual(["a", "b"]);
  });

  it("closes every open chat on Close all, then starts a new one", () => {
    open({ a: "idle", b: "streaming" }, "a");
    renderManager();

    fireEvent.click(within(history()).getByRole("button", { name: "Close all" }));
    fireEvent.click(within(within(history()).getByRole("group", { name: "Close all chats?" })).getByRole("button", { name: "Close all" }));

    const { activeSessionIds } = useChatSessionStore.getState();
    expect(activeSessionIds).toHaveLength(1);
    expect(activeSessionIds).not.toContain("a");
    expect(useChatStore.getState().sessions.b).toBeUndefined();
  });

  it("closes on Escape", () => {
    open({ a: "idle" }, "a");
    renderManager();

    act(() => {
      fireEvent.keyDown(within(history()).getByRole("textbox", { name: "Search chats" }), { key: "Escape" });
    });
    expect(onHistoryClose).toHaveBeenCalled();
  });

  it("shows no History while it is closed", () => {
    open({ a: "idle" }, "a");
    renderManager(false);
    expect(screen.queryByRole("region", { name: "Chat history" })).not.toBeInTheDocument();
  });
});
