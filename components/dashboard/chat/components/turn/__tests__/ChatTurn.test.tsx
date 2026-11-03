import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import type { ChatMessage } from "../../../types/chat.types";
import ChatTurn from "../ChatTurn";
import { buildTurns } from "../turnModel";

jest.mock("@/lib/markdown/MarkdownRenderer", () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: jest.fn() }) }));
jest.mock("@/lib/swrFetchers", () => ({
  fetcherCvs: jest.fn().mockResolvedValue([{ id: "cv-1", cv_name: "Stripe - Frontend Engineer" }]),
}));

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
const finished = (id: string, name: string, label: string, input: Record<string, unknown> = {}, resultExtra: Record<string, unknown> = {}) => [
  msg("TOOL_CALL", name, { metadata: { type: "tool_call", tool_call_id: id, tool_name: name, tool_input: input, user_facing_msg: label } }),
  msg("TOOL_RESULT", `Result from: ${name}`, { metadata: { type: "tool_result", tool_call_id: id, tool_name: name, tool_output: "ok", status: "ok", ...resultExtra } }),
];

const renderTurn = (messages: ChatMessage[], { running = false, liveReasoning = "" } = {}) => {
  const view = (isRunning: boolean, reasoning = liveReasoning) => {
    const [turn] = buildTurns(messages, { lastTurnRunning: isRunning, liveReasoning: reasoning });
    return (
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ThemeProvider theme={createAppTheme()}>
          <ChatTurn turn={turn} plan={null} streamState="idle" animateRow={() => false} />
        </ThemeProvider>
      </SWRConfig>
    );
  };
  const utils = render(view(running));
  return { ...utils, rerunAs: (isRunning: boolean, reasoning?: string) => utils.rerender(view(isRunning, reasoning)) };
};

const inBoundedArea = (el: HTMLElement) => el.closest('[data-testid="bounded-area"]');

/** jsdom has no layout: report these sizes for every element. */
const mockLayout = (sizes: { scrollHeight: () => number; clientHeight: () => number }) => {
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: sizes.scrollHeight });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: sizes.clientHeight });
};
const clearLayout = () => {
  Reflect.deleteProperty(HTMLElement.prototype, "scrollHeight");
  Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
};

/** Two steps of different kinds, so they stay two rows. */
const twoSteps = [msg("USER", "Go"), ...finished("a", "get_job", "Reading the job"), ...finished("b", "update_summary_section", "Writing the summary"), msg("AGENT", "All done.")];

describe("the work line", () => {
  it("sums up a finished turn and opens and closes the work", async () => {
    renderTurn([
      ...twoSteps.slice(0, -1),
      msg("AGENT", "All done.", { credits_used: 250, elapsed_time: 186 }),
    ]);

    const line = screen.getByRole("button", { name: "Worked 3m 6s · 2 steps · $2.50" });
    expect(line).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Reading the job")).not.toBeInTheDocument();

    fireEvent.click(line);
    expect(line).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Read the job")).toBeInTheDocument();
    expect(screen.getByText("Wrote the summary")).toBeInTheDocument();

    fireEvent.click(line);
    expect(line).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByText("Read the job")).not.toBeInTheDocument());
  });

  it("is left out of a turn with no steps and no thinking", () => {
    renderTurn([msg("USER", "Hi"), msg("AGENT", "Hello there")]);

    expect(screen.queryByRole("button", { name: /Worked/ })).not.toBeInTheDocument();
    expect(screen.getByTestId("markdown")).toHaveTextContent("Hello there");
  });

  it("shows what Curri does now and the time while the turn runs", () => {
    renderTurn([msg("USER", "Go"), msg("TOOL_CALL", "get_job", { metadata: { type: "tool_call", tool_call_id: "a", tool_name: "get_job", user_facing_msg: "Reading the job" } })], { running: true });

    const line = screen.getByRole("button", { name: /Reading the job/ });
    expect(line).toHaveTextContent(/\d+:\d{2}$/);
  });
});

describe("the fold", () => {
  it("is open while the turn runs and closes itself when it finishes", async () => {
    const { rerunAs } = renderTurn(twoSteps.slice(0, -1), { running: true });
    expect(screen.getByText("Read the job")).toBeInTheDocument();

    rerunAs(false);
    expect(screen.getByRole("button", { name: /Worked/ })).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByText("Read the job")).not.toBeInTheDocument());
  });

  it("stays as the user left it when they toggled it during the turn", () => {
    const { rerunAs } = renderTurn(twoSteps.slice(0, -1), { running: true });
    const line = screen.getByRole("button", { name: /Working/ });
    fireEvent.click(line);
    fireEvent.click(line);

    rerunAs(false);
    expect(screen.getByText("Read the job")).toBeInTheDocument();
  });

  it("shows only the last four items while running, under an earlier steps button", () => {
    const labels = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
    const messages = [msg("USER", "Go"), ...labels.flatMap((label, i) => finished(`s${i}`, `custom_tool_${i}`, `${label} step`))];
    renderTurn(messages, { running: true });

    expect(screen.queryByText("First step")).not.toBeInTheDocument();
    expect(screen.queryByText("Second step")).not.toBeInTheDocument();
    expect(screen.getByText("Third step")).toBeInTheDocument();
    expect(screen.getByText("Sixth step")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "2 earlier steps" }));
    expect(screen.getByText("First step")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /earlier steps/ })).not.toBeInTheDocument();
  });

  it("opens a merged group to its steps, and a step to its readable details", () => {
    const messages = [
      msg("USER", "Go"),
      ...finished("a", "write_file", "", { file_path: "/templates/t1/sections/summary.hbs", content: "<p>{{summary}}</p>" }),
      ...finished("b", "write_file", "", { file_path: "/templates/t1/sections/skills.hbs", content: "<ul/>" }),
    ];
    renderTurn(messages, { running: true });

    fireEvent.click(screen.getByRole("button", { name: "Wrote 2 template files" }));
    fireEvent.click(screen.getByRole("button", { name: "Wrote the summary section" }));
    expect(screen.getByText("Wrote to Summary section")).toBeInTheDocument();
    expect(screen.getByText("<p>{{summary}}</p>")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Raw" })[0]);
    expect(screen.getByText(/"file_path": "\/templates\/t1\/sections\/summary.hbs"/)).toBeInTheDocument();
  });

  it("scrolls a step's details inside one bounded area", () => {
    const messages = [msg("USER", "Go"), ...finished("a", "write_file", "", { file_path: "/templates/t1/sections/summary.hbs", content: "<p>{{summary}}</p>" })];
    renderTurn(messages, { running: true });

    fireEvent.click(screen.getByRole("button", { name: "Wrote the summary section" }));
    expect(inBoundedArea(screen.getByText("<p>{{summary}}</p>"))).not.toBeNull();
    expect(inBoundedArea(screen.getByRole("button", { name: "Raw" }))).not.toBeNull();
  });
});

describe("thinking", () => {
  const thought = (extra: Record<string, unknown>) => msg("AGENT", "On it.", { metadata: { reasoning: "They want a one-page CV.", reasoning_seconds: 6, ...extra } });

  it("shows Thought for 6s, opening to the summary of the reasoning", () => {
    renderTurn([msg("USER", "Go"), thought({}), ...finished("a", "get_job", "Reading the job"), msg("AGENT", "Done")]);
    fireEvent.click(screen.getByRole("button", { name: /Worked/ }));

    const row = screen.getByRole("button", { name: "Thought for 6s" });
    expect(screen.queryByText("They want a one-page CV.")).not.toBeInTheDocument();
    fireEvent.click(row);
    expect(screen.getByText("They want a one-page CV.")).toBeInTheDocument();
    expect(inBoundedArea(screen.getByText("They want a one-page CV."))).not.toBeNull();
  });

  it("makes an opened thought a labelled, focusable region once it scrolls", () => {
    mockLayout({ scrollHeight: () => 500, clientHeight: () => 224 });
    try {
      renderTurn([msg("USER", "Go"), thought({}), ...finished("a", "get_job", "Reading the job"), msg("AGENT", "Done")]);
      fireEvent.click(screen.getByRole("button", { name: /Worked/ }));
      fireEvent.click(screen.getByRole("button", { name: "Thought for 6s" }));

      const area = screen.getByRole("region", { name: "Thinking" });
      expect(area).toHaveAttribute("tabindex", "0");
    } finally {
      clearLayout();
    }
  });

  describe("while it streams", () => {
    const running = [msg("USER", "Go"), ...finished("a", "get_job", "Reading the job")];
    const liveText = () => screen.getByTestId("thinking-live-text");

    afterEach(clearLayout);

    it("scrolls to the end each time the text changes", () => {
      let height = 300;
      mockLayout({ scrollHeight: () => height, clientHeight: () => 80 });
      const { rerunAs } = renderTurn(running, { running: true, liveReasoning: "First line of thought" });
      expect(liveText().scrollTop).toBe(300);

      height = 420;
      rerunAs(true, "First line of thought and a good deal more");
      expect(liveText().scrollTop).toBe(420);
    });

    it("stops following once the reader scrolls up, and resumes at the end", () => {
      let height = 300;
      mockLayout({ scrollHeight: () => height, clientHeight: () => 80 });
      const { rerunAs } = renderTurn(running, { running: true, liveReasoning: "First line of thought" });

      liveText().scrollTop = 40;
      fireEvent.scroll(liveText());
      height = 420;
      rerunAs(true, "First line of thought and a good deal more");
      expect(liveText().scrollTop).toBe(40);

      liveText().scrollTop = 340;
      fireEvent.scroll(liveText());
      height = 500;
      rerunAs(true, "First line of thought and a good deal more, then more still");
      expect(liveText().scrollTop).toBe(500);
    });
  });

  it("streams the live reasoning as Thinking while the turn runs", () => {
    renderTurn([msg("USER", "Go"), ...finished("a", "get_job", "Reading the job")], { running: true, liveReasoning: "Comparing the job with the profile" });

    const live = screen.getAllByTestId("thinking-row").find((row) => row.getAttribute("data-live") === "true")!;
    expect(within(live).getByText("Thinking")).toBeInTheDocument();
    expect(within(live).getByText("Comparing the job with the profile")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Thinking/ })).toBeInTheDocument();
  });
});

describe("started Curris", () => {
  it("opens to its steps, its report and its brief", () => {
    const messages = [
      msg("USER", "Go"),
      msg("TOOL_CALL", "task", { metadata: { type: "tool_call", tool_call_id: "k1", tool_name: "task", tool_input: { description: "Tailor the Marvik CV\nKeep it short." } } }),
      ...finished("c1", "get_job", "Reading the job").map((row) => ({ ...row, metadata: { ...row.metadata, parent_tool_call_id: "k1" } })),
      msg("TOOL_RESULT", "", { metadata: { type: "tool_result", tool_call_id: "k1", tool_name: "task", tool_output: "The Marvik CV is ready.", status: "ok" } }),
    ];
    renderTurn(messages, { running: true });

    const lane = screen.getByTestId("lane");
    expect(within(lane).getByRole("button", { name: /Tailor the Marvik CV/ })).toBeInTheDocument();
    fireEvent.click(within(lane).getByRole("button", { name: /Tailor the Marvik CV/ }));
    expect(within(lane).getByText("Read the job")).toBeInTheDocument();
    expect(within(lane).getByText("The Marvik CV is ready.")).toBeInTheDocument();
    expect(within(lane).queryByRole("button", { name: /Show (more|less)/ })).not.toBeInTheDocument();
    expect(inBoundedArea(within(lane).getByText("The Marvik CV is ready."))).not.toBeNull();
    fireEvent.click(within(lane).getByRole("button", { name: "Brief" }));
    expect(within(lane).getByText(/Keep it short\./)).toBeInTheDocument();
    expect(inBoundedArea(within(lane).getByText(/Keep it short\./))).not.toBeNull();
  });
});

describe("result cards", () => {
  it("links to what the turn changed and lists the changes", async () => {
    renderTurn([
      msg("USER", "Go", { metadata: { contextItems: [{ type: "template", label: "ATS, minimal" }] } }),
      ...finished("a", "write_file", "", { file_path: "/templates/tpl-9/sections/summary.hbs", content: "x" }),
      ...finished("b", "update_summary_section", "Writing the summary", {}, { cv_id: "cv-1" }),
      ...finished("c", "add_experience_data_tool", "Adding your Curri project"),
      msg("AGENT", "Done."),
    ]);

    const [template, cv, profile] = screen.getAllByTestId("result-card");
    expect(within(template).getByRole("link", { name: "Open in editor" })).toHaveAttribute("href", "/dashboard/cv-templates/tpl-9");
    expect(within(template).getByText("ATS, minimal")).toBeInTheDocument();
    expect(within(cv).getByRole("link", { name: "Open CV" })).toHaveAttribute("href", "/dashboard/my-cvs/cv-1");
    expect(await within(cv).findByText("Stripe - Frontend Engineer")).toBeInTheDocument();
    expect(within(profile).getByRole("link", { name: "Review" })).toHaveAttribute("href", "/dashboard/profile");

    fireEvent.click(within(profile).getByRole("button", { name: "Show changes" }));
    expect(within(profile).getByText("Added your Curri project")).toBeInTheDocument();
    expect(inBoundedArea(within(profile).getByText("Added your Curri project"))).not.toBeNull();
  });

  it("shows the cards before the answer", () => {
    renderTurn([msg("USER", "Go"), ...finished("c", "add_experience_data_tool", "Adding your Curri project"), msg("AGENT", "Done.")]);

    const card = screen.getByTestId("result-card");
    const answer = screen.getByTestId("markdown");
    expect(card.compareDocumentPosition(answer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("events", () => {
  it("draws summarized and fallback rows as divider lines, and the Stopped note", () => {
    const [turn] = buildTurns(
      [msg("USER", "Go"), msg("SYSTEM", "Earlier messages summarized", { metadata: { type: "context_summarized" } }), msg("AGENT", "Hi")],
      { lastTurnRunning: false, stoppedTurns: [1] }
    );
    render(
      <ThemeProvider theme={createAppTheme()}>
        <ChatTurn turn={turn} plan={null} streamState="idle" animateRow={() => false} />
      </ThemeProvider>
    );

    expect(screen.getByRole("separator", { name: "Earlier messages summarized" })).toBeInTheDocument();
    expect(screen.getByText("Stopped. Nothing after the last finished step was kept.")).toBeInTheDocument();
  });
});
