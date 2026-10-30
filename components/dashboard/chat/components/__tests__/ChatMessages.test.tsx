import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { TodoItem } from "@/hooks/useTodoState";
import ChatMessages from "../ChatMessages";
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
  msg("TOOL_RESULT", "", { metadata: { type: "tool_result", tool_call_id: id, tool_name: name, tool_output: output } });
const todo = (id: string, status: TodoItem["status"], content: string): TodoItem => ({ id, content, status, owner: null, details: null });

/** A finished tailoring turn: a paragraph, the plan written, two steps, a specialist's context, the answer. */
const tailoringRun = (): ChatMessage[] => [
  msg("USER", "Tailor my CV for the Staff Engineer role.", { metadata: { contextItems: [{ type: "job", label: "Staff Engineer at Beta" }] } }),
  msg("AGENT", "I'll read the posting, check it against your profile, then write the CV."),
  call("w1", "write_todo", { tool_input: { merge: false } }),
  result("w1", "write_todo"),
  call("t1", "get_profile", { user_facing_msg: "Reading your profile", tool_input: { section: "experience" } }),
  result("t1", "get_profile", { output: "4 roles" }),
  call("t2", "save_cv", { user_facing_msg: "Saving your CV" }),
  result("t2", "save_cv", null),
  call("s1", "send_job_analysis", {
    context_metadata: { type: "context_gathering", agent: "analyst", category: "Job analysis", item_label: "Requirements", item_id: "job_analysis", raw_data: {} },
  }),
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
  it("lays a turn out as the bubble, Curri's paragraph, the plan, compact steps, the answer and the closing line", () => {
    renderMessages({ messages: tailoringRun(), todos: plan });

    const bubble = screen.getByTestId("user-message");
    expect(bubble).toHaveTextContent("Tailor my CV for the Staff Engineer role.");
    expect(within(bubble).getByRole("button", { name: "With Job: Staff Engineer at Beta" })).toBeInTheDocument();

    const rows = screen.getAllByTestId("curri-row");
    // The mark on Curri's first row only.
    expect(rows.map((row) => row.getAttribute("data-avatar"))).toEqual(["true", "false", "false", "false", "false"]);
    expect(rows[0]).toHaveTextContent("I'll read the posting");
    expect(within(rows[1]).getByRole("region", { name: "Plan" })).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent("Reading your profile");
    expect(rows[3]).toHaveTextContent("Saving your CV");
    expect(rows[4]).toHaveTextContent("Your CV is ready.");
    // The plan card stands for the plan's own steps.
    expect(screen.queryByText("Wrote todo")).not.toBeInTheDocument();

    expect(screen.getByTestId("meta-line")).toHaveTextContent("4 steps · $0.46 · 42s · Context: 1 item");
  });

  it("shows each leaf step waiting, running or done, indented under its parent", () => {
    renderMessages({ messages: tailoringRun(), todos: plan });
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
    renderMessages({ messages: tailoringRun(), todos: plan });

    expect(screen.queryByRole("button", { name: /Saving your CV/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reading your profile: show details" }));
    expect(screen.getByText("Input")).toBeInTheDocument();
    expect(screen.getByText(/"section": "experience"/)).toBeInTheDocument();
    expect(screen.getByText(/"output": "4 roles"/)).toBeInTheDocument();
  });

  it("opens the closing line to the context Curri gathered", () => {
    renderMessages({ messages: tailoringRun(), todos: plan });

    fireEvent.click(screen.getByTestId("meta-line"));

    const region = screen.getByRole("region", { name: "Gathered context" });
    expect(within(region).getByText("Job analysis")).toBeInTheDocument();
    expect(within(region).getByText("Requirements")).toBeInTheDocument();
  });

  it("shows what Curri is doing under a running turn, and no closing line yet", () => {
    renderMessages({
      messages: [msg("USER", "Go"), call("t1", "get_profile", { user_facing_msg: "Reading your profile" })],
      isAgentProcessing: true,
      status: "Matching your profile",
    });

    expect(screen.getByTestId("tool-row")).toHaveAttribute("data-state", "loading");
    expect(screen.getByRole("status")).toHaveTextContent("Matching your profile");
    expect(screen.queryByTestId("meta-line")).not.toBeInTheDocument();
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
    expect(rows[1]).toHaveTextContent("Stopped. Nothing after the last finished step was kept.");
    expect(rows[rows.length - 1]).not.toHaveTextContent("Stopped.");
  });

  it("stops a step that never finished once its run is over, and keeps the plan still", () => {
    renderMessages({ messages: [msg("USER", "Go"), call("w1", "write_todo"), result("w1", "write_todo"), call("t1", "get_profile")], todos: plan });

    expect(screen.getByTestId("tool-row")).toHaveAttribute("data-state", "stopped");
    const card = screen.getByRole("region", { name: "Plan" });
    expect(within(card).getAllByRole("listitem")[3].querySelector("[data-spinning]")).toHaveAttribute("data-spinning", "false");
  });

  it("spins a running step only while its turn runs", () => {
    renderMessages({ messages: [msg("USER", "Go"), call("w1", "write_todo"), result("w1", "write_todo"), call("t1", "get_profile")], todos: plan, isAgentProcessing: true });

    expect(screen.getByTestId("tool-row")).toHaveAttribute("data-state", "loading");
    const card = screen.getByRole("region", { name: "Plan" });
    expect(within(card).getAllByRole("listitem")[3].querySelector("[data-spinning]")).toHaveAttribute("data-spinning", "true");
  });

  it("shows the context gathered so far while Curri works", () => {
    const specialist = call("s1", "send_job_analysis", {
      context_metadata: { type: "context_gathering", agent: "analyst", category: "Job analysis", item_label: "Requirements", item_id: "job_analysis", raw_data: {} },
    });
    renderMessages({ messages: [msg("USER", "Go"), call("t1", "get_profile"), specialist], isAgentProcessing: true });

    expect(screen.getByTestId("meta-line")).toHaveTextContent("Context: 1 item");
    expect(screen.getByTestId("meta-line")).not.toHaveTextContent("step");
  });

  it("keeps a finished turn's step count when a later turn takes the plan", () => {
    const first = [msg("USER", "A"), call("w1", "write_todo"), result("w1", "write_todo"), msg("AGENT", "Done A")];
    const { rerender } = renderMessages({ messages: first, todos: plan.slice(0, 3) });
    expect(screen.getByTestId("meta-line")).toHaveTextContent("2 steps");

    const second = [...first, msg("USER", "B"), call("w2", "write_todo"), result("w2", "write_todo"), msg("AGENT", "Done B")];
    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <ChatMessages messages={second} isAgentProcessing={false} todos={plan} />
      </ThemeProvider>
    );

    expect(screen.getAllByTestId("meta-line").map((line) => line.textContent)).toEqual([expect.stringContaining("2 steps"), expect.stringContaining("4 steps")]);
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
    rerender(view([...first, msg("USER", "B")], newPlan));

    expect(screen.getByRole("region", { name: "Plan" })).toHaveTextContent("Read the posting");

    rerender(view([...first, msg("USER", "B"), call("w2", "write_todo")], newPlan));
    expect(screen.getByRole("region", { name: "Plan" })).toHaveTextContent("Write the cover letter");
  });

  it("invites a first message in an empty chat", () => {
    renderMessages();
    expect(screen.getByText("Ask about a job, a CV or your applications.")).toBeInTheDocument();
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
    expect(rows[1]).toHaveAttribute("data-animate", "true");

    // A refetch gives the same rows new ids: they stay still.
    rerender(view([msg("USER", "Go"), msg("AGENT", "Hi"), msg("USER", "More"), msg("AGENT", "Sure")]));
    expect(screen.getAllByTestId("curri-row").map((row) => row.getAttribute("data-animate"))).toEqual(["false", "false"]);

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
