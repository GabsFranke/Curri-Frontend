import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { TodoItem } from "@/hooks/useTodoState";
import ChatMessages from "../ChatMessages";
import { EMPTY_TURN_STREAM, applyTurnEvents } from "@/lib/chat/turnStream";
import { ChatMessage } from "../../types/chat.types";

jest.mock("@/lib/markdown/MarkdownRenderer", () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: jest.fn() }) }));

let seq = 0;
const msg = (role: ChatMessage["role"], content: ChatMessage["content"], extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `m${++seq}`,
  role,
  content,
  timestamp: "2026-10-29T10:00:00Z",
  agent_type: null,
  metadata: null,
  ...extra,
});
const call = (id: string, name: string, extra: Record<string, unknown> = {}) =>
  msg("TOOL_CALL", name, { metadata: { type: "tool_call", tool_call_id: id, tool_name: name, ...extra } });
const result = (id: string, name: string, output: unknown = "ok") =>
  msg("TOOL_RESULT", "", { metadata: { type: "tool_result", tool_call_id: id, tool_name: name, tool_output: output, status: "ok" } });
const todo = (id: string, status: TodoItem["status"], content: string): TodoItem => ({ id, content, status, owner: null, details: null });

/** A finished tailoring turn: a paragraph, the plan written, two steps, the answer. */
const tailoringRun = (): ChatMessage[] => [
  msg("USER", "Tailor my CV for the Staff Engineer role.", { metadata: { contextItems: [{ type: "job", label: "Staff Engineer at Beta" }] } }),
  msg("AGENT", "I'll read the posting, check it against your profile, then write the CV."),
  call("w1", "write_todo", { tool_input: { merge: false } }),
  result("w1", "write_todo"),
  call("t1", "get_profile", { user_facing_msg: "Reading your profile", tool_input: { section: "experience" } }),
  result("t1", "get_profile", "4 roles"),
  call("t2", "save_cv", { user_facing_msg: "Saving your CV" }),
  result("t2", "save_cv", null),
  msg("AGENT", "Your CV is ready.", { credits_used: 46, elapsed_time: 42 }),
];

const plan = [
  todo("1", "completed", "Read the posting"),
  todo("2", "in_progress", "Write the CV"),
  todo("2.1", "completed", "Summary"),
  todo("2.2", "in_progress", "Experience"),
  todo("2.3", "pending", "Skills"),
];

const renderMessages = (props: Partial<React.ComponentProps<typeof ChatMessages>> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatMessages messages={[]} isAgentProcessing={false} {...props} />
    </ThemeProvider>
  );

const setReducedMotion = (reduced: boolean) => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: reduced && query.includes("reduce"),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
};

beforeEach(() => setReducedMotion(false));

describe("ChatMessages turn layout", () => {
  it("lays a turn out in order: the bubble, Curri's opening text, the fold and the answer", () => {
    renderMessages({ messages: tailoringRun(), todos: plan });

    const bubble = screen.getByTestId("user-message");
    expect(bubble).toHaveTextContent("Tailor my CV for the Staff Engineer role.");
    expect(within(bubble).getByRole("button", { name: "With Job: Staff Engineer at Beta" })).toBeInTheDocument();

    // The opening text, the fold of work and the answer, in arrival order, with the mark on the first row; the work is folded away.
    expect(screen.getAllByTestId("curri-row").map((row) => row.getAttribute("data-avatar"))).toEqual(["true", "false", "false"]);
    expect(screen.getAllByTestId("markdown")[0]).toHaveTextContent("I'll read the posting");
    const line = screen.getByRole("button", { name: "Worked 42s · 2 steps · $0.46" });
    expect(line).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Read your profile")).not.toBeInTheDocument();
    expect(screen.getAllByTestId("markdown").at(-1)).toHaveTextContent("Your CV is ready.");

    fireEvent.click(line);
    expect(screen.getByRole("region", { name: "Plan" })).toBeInTheDocument();
    expect(screen.getByText("Read your profile")).toBeInTheDocument();
    expect(screen.getByText("Saved your CV")).toBeInTheDocument();
    // The plan block stands for the plan's own steps.
    expect(screen.queryByText("Write todo")).not.toBeInTheDocument();
  });

  it("shows each leaf step waiting, running or done, indented under its parent", () => {
    renderMessages({ messages: tailoringRun(), todos: plan, isAgentProcessing: true });
    const card = screen.getByRole("region", { name: "Plan" });

    expect(within(card).getByText("2 of 4 steps done")).toBeInTheDocument();
    expect(within(card).getByText("2/4")).toHaveAttribute("aria-hidden", "true");
    const items = within(card).getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("data-status"))).toEqual(["completed", "parent", "completed", "in_progress", "pending"]);
    expect(within(items[3]).getByRole("img", { name: "Running" })).toBeInTheDocument();
    expect(within(items[4]).getByRole("img", { name: "Waiting" })).toBeInTheDocument();
    expect(within(items[0]).getByRole("img", { name: "Done" })).toBeInTheDocument();
  });

  it("opens a step with details, and only such a step", () => {
    renderMessages({ messages: tailoringRun(), todos: plan, isAgentProcessing: true });

    expect(screen.queryByRole("button", { name: /Saved your CV/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Read your profile" }));
    expect(screen.getByText("experience")).toBeInTheDocument();
    expect(screen.getByText("4 roles")).toBeInTheDocument();
  });

  it("shows what Curri is doing under a running turn", () => {
    renderMessages({
      messages: [msg("USER", "Go"), call("t1", "get_profile", { user_facing_msg: "Reading your profile" })],
      isAgentProcessing: true,
    });

    expect(screen.getByTestId("step-row")).toHaveAttribute("data-state", "running");
    expect(screen.getByRole("button", { name: /Reading your profile/ })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows the live thinking of the run", () => {
    renderMessages({
      messages: [msg("USER", "Go"), call("t1", "get_profile", { user_facing_msg: "Reading your profile" })],
      isAgentProcessing: true,
      turnStream: applyTurnEvents(EMPTY_TURN_STREAM, [
        { id: 1, event: "block_start", data: { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: { name: "Curri", parentToolCallId: null } } },
        { id: 2, event: "block_delta", data: { key: "c1:0", text: "Looking at the gaps first" } },
      ]),
    });

    expect(screen.getByText("Looking at the gaps first")).toBeInTheDocument();
  });

  // Why the token event stays: with no row in view (a run joined from another tab, or before the chat's
  // messages load) the turn exists only because the token text makes a synthetic row. The block events
  // alone give the turn no place, so their text does not show.
  it("shows a streamed block with no row in view only through the token text's row", () => {
    const stream = applyTurnEvents(EMPTY_TURN_STREAM, [
      { id: 1, event: "block_start", data: { key: "c1:0", callId: "c1", blockIndex: 0, kind: "text", agent: { name: "Curri", parentToolCallId: null } } },
      { id: 2, event: "block_delta", data: { key: "c1:0", text: "Hi there" } },
    ]);

    const { unmount } = renderMessages({ messages: [], isAgentProcessing: true, turnStream: stream });
    expect(screen.queryByText("Hi there")).not.toBeInTheDocument();
    expect(screen.getByTestId("typing-row")).toBeInTheDocument();
    unmount();

    renderMessages({ messages: [msg("AGENT", "Hi there", { id: "streaming-agent-message" })], isAgentProcessing: true, turnStream: stream });
    expect(screen.getByText("Hi there")).toBeInTheDocument();
    expect(screen.queryByTestId("typing-row")).not.toBeInTheDocument();
  });

  it("shows a stream notice as an error, apart from Curri's text", () => {
    renderMessages({
      messages: [msg("USER", "Go"), msg("AGENT", "Half an answer", { id: "streaming-agent-message" })],
      streamState: "error",
      notice: "Connection lost. Please try again.",
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Connection lost. Please try again.");
    expect(screen.getByTestId("markdown")).toHaveTextContent("Half an answer");
  });

  it("shows the restart notice under the last turn of an interrupted run", () => {
    renderMessages({
      messages: [msg("USER", "Go"), msg("AGENT", "Reading the posting")],
      streamState: "interrupted",
      notice: "Curri stopped because the server restarted. Your conversation is saved, so send a message to continue.",
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Curri stopped because the server restarted.");
    expect(screen.getByRole("alert")).toHaveTextContent("Server restarted");
    expect(screen.getByRole("alert")).not.toHaveTextContent("Connection lost");
  });

  it("shows a dropped connection as a warning while it reconnects, and the streamed text as Curri's", () => {
    renderMessages({
      messages: [msg("USER", "Go"), msg("AGENT", "Reading the posting", { id: "streaming-agent-message" })],
      isAgentProcessing: true,
      streamState: "reconnecting",
      notice: "Connection lost. Waiting for network to reconnect...",
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Connection lost");
    expect(screen.getByTestId("markdown")).toHaveTextContent("Reading the posting");
  });

  it("closes each stopped turn with the stopped note, by its user message's number", () => {
    renderMessages({
      messages: [msg("USER", "Go"), msg("AGENT", "Half"), msg("USER", "Again"), msg("AGENT", "Done")],
      stoppedTurns: [1],
    });

    const rows = screen.getAllByTestId("curri-row");
    expect(rows[0]).toHaveTextContent("Half");
    expect(rows[1]).toHaveTextContent("Stopped. Nothing after the last finished step was kept.");
    expect(screen.getAllByText(/Stopped\./)).toHaveLength(1);
  });

  it("stops a step that never finished once its run is over, and keeps the plan still", () => {
    renderMessages({ messages: [msg("USER", "Go"), call("w1", "write_todo"), result("w1", "write_todo"), call("t1", "get_profile")], todos: plan });

    fireEvent.click(screen.getByRole("button", { name: /Worked/ }));
    expect(screen.getByTestId("step-row")).toHaveAttribute("data-state", "stopped");
    const card = screen.getByRole("region", { name: "Plan" });
    expect(within(card).getAllByRole("listitem")[3].querySelector("[data-spinning]")).toHaveAttribute("data-spinning", "false");
  });

  it("spins a running step only while its turn runs", () => {
    renderMessages({ messages: [msg("USER", "Go"), call("w1", "write_todo"), result("w1", "write_todo"), call("t1", "get_profile")], todos: plan, isAgentProcessing: true });

    expect(screen.getByTestId("step-row")).toHaveAttribute("data-state", "running");
    const card = screen.getByRole("region", { name: "Plan" });
    expect(within(card).getAllByRole("listitem")[3].querySelector("[data-spinning]")).toHaveAttribute("data-spinning", "true");
  });

  it("gives each turn its own work line and cost", () => {
    const first = [msg("USER", "A"), call("t1", "get_job"), result("t1", "get_job"), msg("AGENT", "Done A", { credits_used: 10 })];
    const second = [...first, msg("USER", "B"), call("t2", "get_job"), result("t2", "get_job"), msg("AGENT", "Done B", { credits_used: 30 })];
    renderMessages({ messages: second });

    expect(screen.getAllByRole("button", { name: /Worked/ }).map((line) => line.textContent)).toEqual(["Worked · 1 step · $0.10", "Worked · 1 step · $0.30"]);
  });

  it("keeps the plan in the earlier turn until the running turn writes it", () => {
    const first = [msg("USER", "A"), call("w1", "write_todo"), result("w1", "write_todo"), msg("AGENT", "Done A")];
    const view = (messages: ChatMessage[], todos: TodoItem[]) => (
      <ThemeProvider theme={createAppTheme()}>
        <ChatMessages messages={messages} isAgentProcessing todos={todos} />
      </ThemeProvider>
    );
    const newPlan = [todo("1", "in_progress", "Write the cover letter")];
    const { rerender } = render(view([...first, msg("USER", "B")], plan));
    fireEvent.click(screen.getByRole("button", { name: /Worked/ }));
    rerender(view([...first, msg("USER", "B")], newPlan));

    expect(screen.getByRole("region", { name: "Plan" })).toHaveTextContent("Read the posting");

    rerender(view([...first, msg("USER", "B"), call("w2", "write_todo")], newPlan));
    expect(screen.getByRole("region", { name: "Plan" })).toHaveTextContent("Write the cover letter");
  });

  it("invites a first message in an empty chat", () => {
    renderMessages();
    expect(screen.getByText("Ask about a job, a CV or your applications.")).toBeInTheDocument();
  });

  it("shows a working row for a run with no message in view yet", () => {
    renderMessages({ isAgentProcessing: true });
    expect(screen.getByTestId("typing-row")).toHaveTextContent("Working");
    expect(screen.getByRole("status")).toHaveTextContent("Working");
  });

  it("fades in only the messages that arrive while the chat is open, and none with reduced motion", () => {
    const view = (messages: ChatMessage[], props: Partial<React.ComponentProps<typeof ChatMessages>> = {}) => (
      <ThemeProvider theme={createAppTheme()}>
        <ChatMessages messages={messages} isAgentProcessing={false} {...props} />
      </ThemeProvider>
    );
    const opened = [msg("USER", "Go"), msg("AGENT", "Hi")];
    const { rerender, unmount } = render(view(opened));
    // On open, nothing replays.
    expect(screen.getByTestId("curri-row")).toHaveAttribute("data-animate", "false");

    rerender(view([...opened, msg("USER", "More"), msg("AGENT", "Sure")]));
    const rows = screen.getAllByTestId("curri-row");
    expect(rows[0]).toHaveAttribute("data-animate", "false");
    expect(rows[1]).toHaveAttribute("data-animate", "true");

    // A refetch gives the same rows new ids: they stay the same elements, so nothing replays.
    rerender(view([msg("USER", "Go"), msg("AGENT", "Hi"), msg("USER", "More"), msg("AGENT", "Sure")]));
    expect(screen.getAllByTestId("curri-row")).toEqual(rows);

    // Hidden and shown again (a chat switch): nothing replays.
    rerender(view([...opened, msg("USER", "More"), msg("AGENT", "Sure")], { isVisible: false }));
    rerender(view([...opened, msg("USER", "More"), msg("AGENT", "Sure")], { isVisible: true }));
    expect(screen.getAllByTestId("curri-row").map((row) => row.getAttribute("data-animate"))).toEqual(["false", "false"]);
    unmount();

    setReducedMotion(true);
    const reduced = render(view(opened));
    reduced.rerender(view([...opened, msg("USER", "More"), msg("AGENT", "Sure")]));
    expect(screen.getAllByTestId("curri-row").map((row) => row.getAttribute("data-animate"))).toEqual(["false", "false"]);
  });

  it("keeps the rows that load with an opened chat still", () => {
    const view = (messages: ChatMessage[], ready: boolean) => (
      <ThemeProvider theme={createAppTheme()}>
        <ChatMessages messages={messages} isAgentProcessing={false} ready={ready} />
      </ThemeProvider>
    );
    const { rerender } = render(view([], false));
    rerender(view([msg("USER", "Go"), msg("AGENT", "Hi")], true));

    expect(screen.getByTestId("curri-row")).toHaveAttribute("data-animate", "false");
  });
});
