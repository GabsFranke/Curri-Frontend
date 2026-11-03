import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { TodoItem } from "@/hooks/useTodoState";
import { EMPTY_TURN_STREAM, applyTurnEvent, type TurnStream } from "@/lib/chat/turnStream";
import ChatMessages from "../ChatMessages";
import { buildTurns, type Turn, type WorkItem } from "../turn/turnModel";
import type { ChatMessage } from "../../types/chat.types";

jest.mock("@/lib/markdown/MarkdownRenderer", () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: jest.fn() }) }));

/**
 * Replays a Bedrock-shaped run (thinking, text, tool calls that end when the next block starts, saved rows,
 * results, a started Curri, the answer, the end) through the reducer and ChatMessages, the real DOM, and checks
 * after every event that nothing moved, nothing closed and no window went back.
 */

const CURRI: { name: string; parentToolCallId: string | null } = { name: "Curri", parentToolCallId: null };
const LANE = { name: "Curri", parentToolCallId: "toolu_task" };

let clock = 0;
const stamp = () => new Date(Date.UTC(2026, 10, 3, 10, 0, ++clock)).toISOString();

const row = (role: ChatMessage["role"], id: string, content: string, metadata: Record<string, unknown>, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  role,
  content,
  timestamp: stamp(),
  agent_type: "Curri",
  metadata,
  ...extra,
});
const toolCall = (callId: string, id: string, name: string, input: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  row("TOOL_CALL", `row-${id}`, name, { type: "tool_call", tool_call_id: id, tool_name: name, tool_input: input, call_id: callId, key: id, ...extra });
const toolResult = (callId: string, id: string, name: string, output: unknown = "ok", extra: Record<string, unknown> = {}) =>
  row("TOOL_RESULT", `res-${id}`, "", { type: "tool_result", tool_call_id: id, tool_name: name, tool_output: output, status: "ok", call_id: callId, key: id, ...extra });

interface Step {
  event: string;
  data: unknown;
}
const start = (key: string, callId: string, kind: string, blockIndex: number, agent: typeof CURRI = CURRI, toolName?: string): Step => ({
  event: "block_start",
  data: { key, callId, blockIndex, kind, agent, ...(toolName && { toolName }) },
});
const delta = (key: string, text: string): Step => ({ event: "block_delta", data: { key, text } });
const end = (key: string, input?: Record<string, unknown>): Step => ({ event: "block_end", data: { key, ...(input && { input }) } });
const saved = (message: ChatMessage): Step => ({ event: "message", data: message });

const SKILL_INPUT = { file_path: "/skills/cv/SKILL.md" };
const SUMMARY = { file_path: "/templates/tpl-1/sections/summary.hbs", content: "<p/>" };
const SKILLS = { file_path: "/templates/tpl-1/sections/skills.hbs", content: "<ul/>" };

/** Four model calls: Curri's first (thinking, text, three tool calls), its second (thinking, two writes, a started Curri), the started Curri's, and the answer. */
const run: Step[] = [
  // Call 1
  start("k1:0", "k1", "thinking", 0),
  delta("k1:0", "They want a "),
  delta("k1:0", "tailored CV."),
  end("k1:0"),
  start("k1:1", "k1", "text", 1),
  delta("k1:1", "I'll read the rules "),
  delta("k1:1", "and the job first."),
  end("k1:1"),
  start("toolu_skill", "k1", "tool_call", 2, CURRI, "read_file"),
  end("toolu_skill", SKILL_INPUT),
  start("toolu_job", "k1", "tool_call", 3, CURRI, "get_job"),
  end("toolu_job", {}),
  start("toolu_plan", "k1", "tool_call", 4, CURRI, "write_todo"),
  end("toolu_plan", { merge: false }),
  saved(row("AGENT", "a1", "I'll read the rules and the job first.", { call_id: "k1", key: "k1:text", reasoning: "They want a tailored CV.", reasoning_seconds: 4 }, { elapsed_time: 6, credits_used: 5 })),
  saved(toolCall("k1", "toolu_skill", "read_file", SKILL_INPUT, { skill: "cv" })),
  saved(toolCall("k1", "toolu_job", "get_job", {}, { user_facing_msg: "Reading the job" })),
  saved(toolCall("k1", "toolu_plan", "write_todo", { merge: false })),
  saved(toolResult("k1", "toolu_skill", "read_file", "# CV rules")),
  saved(toolResult("k1", "toolu_job", "get_job", "Staff Engineer")),
  saved(toolResult("k1", "toolu_plan", "write_todo")),
  // Call 2: thinking, two writes, a started Curri
  start("k2:0", "k2", "thinking", 0),
  delta("k2:0", "Write the template, then ask a second Curri."),
  end("k2:0"),
  start("toolu_w1", "k2", "tool_call", 1, CURRI, "write_file"),
  end("toolu_w1", SUMMARY),
  start("toolu_w2", "k2", "tool_call", 2, CURRI, "write_file"),
  end("toolu_w2", SKILLS),
  start("toolu_task", "k2", "tool_call", 3, CURRI, "task"),
  end("toolu_task", { description: "Check the CV against the job" }),
  saved({ ...toolCall("k2", "toolu_w1", "write_file", SUMMARY, { reasoning: "Write the template, then ask a second Curri.", reasoning_seconds: 9 }), elapsed_time: 20, credits_used: 12 }),
  saved(toolCall("k2", "toolu_w2", "write_file", SKILLS)),
  saved(toolCall("k2", "toolu_task", "task", { description: "Check the CV against the job" })),
  saved(toolResult("k2", "toolu_w1", "write_file")),
  saved(toolResult("k2", "toolu_w2", "write_file")),
  // The started Curri
  start("k3:0", "k3", "thinking", 0, LANE),
  delta("k3:0", "Compare the two."),
  end("k3:0"),
  start("toolu_sub", "k3", "tool_call", 1, LANE, "get_job"),
  end("toolu_sub", {}),
  saved(toolCall("k3", "toolu_sub", "get_job", {}, { parent_tool_call_id: "toolu_task", reasoning: "Compare the two.", reasoning_seconds: 2 })),
  saved(toolResult("k3", "toolu_sub", "get_job", "Staff Engineer", { parent_tool_call_id: "toolu_task" })),
  saved(toolResult("k2", "toolu_task", "task", "The CV matches the job.")),
  // Call 4: the answer
  start("k4:0", "k4", "thinking", 0),
  delta("k4:0", "All steps done."),
  end("k4:0"),
  start("k4:1", "k4", "text", 1),
  delta("k4:1", "Your CV "),
  delta("k4:1", "is ready."),
  end("k4:1"),
  saved(row("AGENT", "a4", "Your CV is ready.", { call_id: "k4", key: "k4:text", reasoning: "All steps done.", reasoning_seconds: 1 }, { elapsed_time: 41, credits_used: 46 })),
  { event: "end", data: { status: "completed" } },
];

const plan: TodoItem[] = [
  { id: "1", content: "Read the job", status: "completed", owner: null, details: null },
  { id: "2", content: "Write the CV", status: "in_progress", owner: null, details: null },
];

const USER = row("USER", "u1", "Tailor my CV.", { type: "user" }, { agent_type: null });

const view = (messages: ChatMessage[], turnStream: TurnStream, running: boolean, todos: TodoItem[]) => (
  <ThemeProvider theme={createAppTheme()}>
    <ChatMessages messages={messages} isAgentProcessing={running} turnStream={turnStream} todos={todos} />
  </ThemeProvider>
);

// ---------------------------------------------------------------- what the DOM shows

interface FoldView {
  key: string;
  open: boolean;
  start: number;
  total: number;
  keys: string[];
}

const foldsOf = (container: HTMLElement): FoldView[] =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-testid="fold"]')).map((fold) => ({
    key: fold.dataset.key!,
    open: fold.dataset.open === "true",
    start: Number(fold.dataset.windowStart),
    total: Number(fold.dataset.items),
    keys: Array.from(fold.querySelectorAll<HTMLElement>("[data-item-key]")).map((el) => el.dataset.itemKey!),
  }));

const messagesOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-testid="message-block"]')).map((el) => ({ key: el.dataset.messageKey!, el }));

/** The blocks of the DOM in order: fold keys and message keys. */
const layoutKeys = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-testid="fold"], [data-testid="message-block"]')).map((el) => el.dataset.key ?? el.dataset.messageKey!);

/** Which item (kind and key) holds each element of the turn: it never changes once the element appears. */
function ownersOf(turn: Turn): Map<string, string> {
  const owners = new Map<string, string>();
  const walk = (items: WorkItem[], prefix: string) => {
    for (const item of items) {
      // A lone step becomes a group when the next step of its kind joins it; every other kind of item is final.
      const own = `${prefix}${item.type === "group" ? "step" : item.type}:${item.key}`;
      owners.set(item.key, own);
      if (item.type === "group") item.steps.forEach((s) => owners.set(s.id, own));
      if (item.type === "lane") walk(item.items, `${own}/`);
    }
  };
  for (const block of turn.blocks) {
    if (block.type === "stretch") walk(block.items, `${block.key}/`);
    else owners.set(block.key, block.key);
  }
  return owners;
}

describe("replaying a run through ChatMessages", () => {
  it("keeps every element, fold and message in place from its first byte, and only grows", () => {
    let stream: TurnStream = EMPTY_TURN_STREAM;
    const messages: ChatMessage[] = [USER];
    const { container, rerender } = render(view(messages, stream, true, []));

    const nodes = new Map<string, HTMLElement>();
    const messageOrder: string[] = [];
    let previousLayout: string[] = [];
    const known = new Map<string, Array<string | null>>();
    const lastStart = new Map<string, number>();
    const lastTotal = new Map<string, number>();
    const owners = new Map<string, string>();
    let todos: TodoItem[] = [];
    let running = true;

    run.forEach(({ event, data }, index) => {
      stream = applyTurnEvent(stream, { id: index + 1, event, data, at: Date.UTC(2026, 10, 3, 10, 0, index) });
      if (event === "message") messages.push(data as ChatMessage);
      if (event === "message" && (data as ChatMessage).metadata?.key === "toolu_plan") todos = plan;
      if (event === "end") running = false;
      rerender(view([...messages], stream, running, todos));
      const where = `after event ${index + 1} (${event} ${(data as { key?: string }).key ?? ""})`;

      // Every message block keeps its node, from its first delta to the end, and the order of the messages only grows.
      const messagesNow = messagesOf(container);
      messagesNow.forEach(({ key, el }) => {
        const seen = nodes.get(key);
        if (seen) expect({ where, same: seen === el }).toEqual({ where, same: true });
        else nodes.set(key, el);
      });
      const keysNow = messagesNow.map((m) => m.key);
      expect({ where, kept: keysNow.slice(0, messageOrder.length) }).toEqual({ where, kept: messageOrder });
      messageOrder.splice(0, messageOrder.length, ...keysNow);
      // The streamed text is in the node's text, in place.
      messagesNow.forEach(({ key, el }) => {
        const element = stream.elements.find((e) => e.key === key)!;
        expect({ where, text: el.textContent }).toEqual({ where, text: element.text });
      });

      // Folds and messages are laid out in arrival order and only grow at the end.
      const layoutNow = layoutKeys(container);
      expect({ where, kept: layoutNow.slice(0, previousLayout.length) }).toEqual({ where, kept: previousLayout });
      previousLayout = layoutNow;

      // No fold closes while the turn runs; each fold's window never moves back and holds the same items in place.
      // (Once the turn ended the folds close, and open to every item.)
      foldsOf(container).forEach((fold) => {
        if (!running) return;
        expect({ where, fold: fold.key, open: fold.open }).toEqual({ where, fold: fold.key, open: true });
        expect({ where, fold: fold.key, ok: fold.start >= (lastStart.get(fold.key) ?? 0) }).toEqual({ where, fold: fold.key, ok: true });
        expect({ where, fold: fold.key, ok: fold.total >= (lastTotal.get(fold.key) ?? 0) }).toEqual({ where, fold: fold.key, ok: true });
        lastStart.set(fold.key, fold.start);
        lastTotal.set(fold.key, fold.total);
        expect(fold.start + fold.keys.length).toBe(fold.total);

        const places = known.get(fold.key) ?? [];
        fold.keys.forEach((key, i) => {
          const at = fold.start + i;
          const earlier = places.indexOf(key);
          expect({ where, fold: fold.key, key, at: earlier === -1 ? at : earlier }).toEqual({ where, fold: fold.key, key, at });
          while (places.length <= at) places.push(null);
          places[at] = key;
        });
        known.set(fold.key, places);
      });

      // An element's item (its own step, a group, the skills line, a lane) never changes once it appears.
      const [turn] = buildTurns([...messages], { lastTurnRunning: running, stream: stream.elements });
      ownersOf(turn).forEach((owner, key) => {
        const before = owners.get(key);
        if (before !== undefined) expect({ where, key, owner }).toEqual({ where, key, owner: before });
        owners.set(key, owner);
      });
    });

    // The turn ended: every fold closes, and what was there is still there.
    expect(foldsOf(container).map((fold) => fold.open)).toEqual([false, false]);
    expect(messageOrder).toEqual(["k1:1", "k4:1"]);
    expect(layoutKeys(container)).toEqual(["k1:0", "k1:1", "toolu_skill", "k4:1"]);

    // Opening the second fold shows every item, in the order they arrived, with the group holding its two writes.
    fireEvent.click(screen.getAllByRole("button", { name: /Worked/ })[1]);
    const [, second] = foldsOf(container);
    expect(second.keys).toEqual(known.get("toolu_skill")!.filter((key): key is string => key !== null));
    expect(second.keys).toEqual(["toolu_skill", "toolu_job", "k2:0", "toolu_w1", "toolu_task", "k4:0"]);
  });

  it("shows the second fold's window moving forward and the earlier fold keeping what it showed", () => {
    let stream: TurnStream = EMPTY_TURN_STREAM;
    const messages: ChatMessage[] = [USER];
    const { container, rerender } = render(view(messages, stream, true, []));
    const windows: number[] = [];
    run.forEach(({ event, data }, index) => {
      stream = applyTurnEvent(stream, { id: index + 1, event, data, at: Date.UTC(2026, 10, 3, 10, 0, index) });
      if (event === "message") messages.push(data as ChatMessage);
      rerender(view([...messages], stream, event !== "end", []));
      const folds = foldsOf(container);
      if (event !== "end" && folds[1]) windows.push(folds[1].start);
    });
    // It started at 0, ended past 0, and never went down.
    expect(windows[0]).toBe(0);
    expect(windows.at(-1)).toBeGreaterThan(0);
    expect(windows).toEqual([...windows].sort((a, b) => a - b));
  });
});

// ---------------------------------------------------------------- reload

/** What a turn shows, without keys: the blocks, their items and labels. */
function signature(turn: Turn) {
  const item = (it: WorkItem): unknown => {
    switch (it.type) {
      case "thinking":
        return { type: it.type, text: it.text, seconds: it.seconds, live: it.live };
      case "skills":
        return { type: it.type, names: it.names };
      case "narration":
        return { type: it.type, text: it.text };
      case "group":
        return { type: it.type, title: it.title, state: it.state, steps: it.steps.map((s) => [s.label, s.state]), issues: it.issues, fixed: it.fixed };
      case "step":
        return { type: it.type, label: it.step.label, state: it.step.state, output: it.step.output };
      case "preview":
        return { type: it.type, label: it.label, state: it.state, pages: it.pages };
      case "lane":
        return { type: it.type, title: it.title, state: it.state, steps: it.steps, report: it.report, items: it.items.map(item) };
    }
  };
  return {
    status: turn.status,
    steps: turn.steps,
    seconds: turn.seconds,
    cost: turn.cost,
    writesPlan: turn.writesPlan,
    blocks: turn.blocks.map((block) =>
      block.type === "message"
        ? { type: block.type, text: block.text, live: block.live }
        : { type: block.type, steps: block.steps, seconds: block.seconds, cost: block.cost, writesPlan: block.writesPlan, items: block.items.map(item) }
    ),
  };
}

describe("a reload after the run", () => {
  const finished = () => {
    let stream: TurnStream = EMPTY_TURN_STREAM;
    const messages: ChatMessage[] = [USER];
    run.forEach(({ event, data }, index) => {
      stream = applyTurnEvent(stream, { id: index + 1, event, data, at: Date.UTC(2026, 10, 3, 10, 0, index) });
      if (event === "message") messages.push(data as ChatMessage);
    });
    return { stream, messages };
  };

  it("builds the same blocks, items and labels from the saved rows alone as the live run ended with", () => {
    const { stream, messages } = finished();

    const [live] = buildTurns(messages, { lastTurnRunning: false, stream: stream.elements });
    const [reloaded] = buildTurns(messages, { lastTurnRunning: false });

    expect(signature(reloaded)).toEqual(signature(live));
    expect(signature(live).blocks.map((block) => block.type)).toEqual(["stretch", "message", "stretch", "message"]);
  });

  it("renders the same text in the same order, folded and opened", () => {
    const { stream, messages } = finished();
    const liveView = render(view(messages, stream, false, plan));
    const live = liveView.container;
    const liveFolded = live.textContent;
    screen.getAllByRole("button", { name: /Worked/ }).forEach((line) => fireEvent.click(line));
    const liveOpened = live.textContent;
    liveView.unmount();

    const reloadedView = render(view(messages, EMPTY_TURN_STREAM, false, plan));
    const reloaded = reloadedView.container;
    expect(reloaded.textContent).toBe(liveFolded);
    screen.getAllByRole("button", { name: /Worked/ }).forEach((line) => fireEvent.click(line));
    expect(reloaded.textContent).toBe(liveOpened);
  });
});
