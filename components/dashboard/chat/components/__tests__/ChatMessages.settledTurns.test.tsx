/**
 * While Curri streams, only the last turn renders again: the turns before it keep their
 * models and their props, so a frame does not repaint the whole conversation.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatMessages from "../ChatMessages";
import { EMPTY_TURN_STREAM, applyTurnEvents, type TurnStream } from "@/lib/chat/turnStream";
import { ChatMessage } from "../../types/chat.types";

const mockUserRenders: Record<string, number> = {};
jest.mock("../messages/UserMessage", () => ({
  __esModule: true,
  default: ({ message }: { message: { id: string; content: string } }) => {
    mockUserRenders[message.id] = (mockUserRenders[message.id] ?? 0) + 1;
    return <div data-testid="user-message">{message.content}</div>;
  },
}));
jest.mock("@/lib/markdown/MarkdownRenderer", () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: jest.fn() }) }));

const row = (id: string, role: ChatMessage["role"], content: string, metadata: ChatMessage["metadata"] = null): ChatMessage => ({
  id,
  role,
  content,
  timestamp: "2026-11-13T10:00:00Z",
  agent_type: null,
  metadata,
});
const CURRI = { name: "Curri", parentToolCallId: null };

const first = row("u1", "USER", "First question");
const firstReply = row("a1", "AGENT", "First answer");
const second = row("u2", "USER", "Second question");
const secondReply = row("a2", "AGENT", "Second answer");
const third = row("u3", "USER", "Third question");

const streamOf = (text: string): TurnStream =>
  applyTurnEvents(EMPTY_TURN_STREAM, [
    { id: 1, event: "block_start", data: { key: "c9:0", callId: "c9", blockIndex: 0, kind: "text", agent: CURRI } },
    { id: 2, event: "block_delta", data: { key: "c9:0", text } },
  ]);

const view = (messages: ChatMessage[], turnStream: TurnStream) => (
  <ThemeProvider theme={createAppTheme()}>
    <ChatMessages messages={messages} isAgentProcessing turnStream={turnStream} />
  </ThemeProvider>
);

beforeEach(() => {
  Object.keys(mockUserRenders).forEach((id) => delete mockUserRenders[id]);
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
});

describe("ChatMessages while Curri streams", () => {
  it("does not render a settled turn again when a new frame arrives", () => {
    const settled = [first, firstReply, second, secondReply, third];
    const { rerender } = render(view(settled, streamOf("Thi")));
    expect(mockUserRenders).toEqual({ u1: 1, u2: 1, u3: 1 });

    // Each frame brings a new messages array and a longer stream; the rows themselves are the same objects.
    rerender(view([...settled], streamOf("Thinking")));
    rerender(view([...settled], streamOf("Thinking about it")));

    expect(mockUserRenders.u1).toBe(1);
    expect(mockUserRenders.u2).toBe(1);
    // The last turn is the one that changes.
    expect(mockUserRenders.u3).toBe(3);
    expect(screen.getAllByTestId("markdown").map((el) => el.textContent)).toContain("Thinking about it");
  });

  it("builds a settled turn again when a tool result lands in it from a later turn", () => {
    const call = row("t1", "TOOL_CALL", "get_profile", { type: "tool_call", tool_call_id: "c1", tool_name: "get_profile", call_id: "c1" });
    const messages = [first, call, second, third];
    const { rerender } = render(view(messages, EMPTY_TURN_STREAM));
    expect(mockUserRenders.u1).toBe(1);

    const late = row("r1", "TOOL_RESULT", "", { type: "tool_result", tool_call_id: "c1", tool_name: "get_profile", tool_output: "4 roles", status: "ok" });
    rerender(view([first, call, second, third, late], EMPTY_TURN_STREAM));

    expect(mockUserRenders.u1).toBe(2);
  });

  it("builds a turn again when its messages are replaced", () => {
    const { rerender } = render(view([first, firstReply, second], EMPTY_TURN_STREAM));
    expect(mockUserRenders.u1).toBe(1);

    rerender(view([{ ...first }, { ...firstReply }, second], EMPTY_TURN_STREAM));

    expect(mockUserRenders.u1).toBe(2);
  });
});
