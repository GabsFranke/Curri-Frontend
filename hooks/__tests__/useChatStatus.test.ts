/**
 * The status of Curri's run: "Working on it" while a task call is open, the
 * other calls' own message as the sub status, and never a waiting state.
 */

import { renderHook } from "@testing-library/react";
import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { useChatStatus } from "../useChatStatus";

let seq = 0;
const row = (role: ChatMessage["role"], metadata: ChatMessage["metadata"]): ChatMessage => ({
  id: `m${++seq}`,
  role,
  content: "",
  timestamp: "2026-11-02T10:00:00Z",
  agent_type: null,
  metadata,
});
const call = (name: string, extra: Record<string, unknown> = {}) =>
  row("TOOL_CALL", { tool_name: name, tool_call_id: `${name}-1`, ...extra });
const result = (name: string) => row("TOOL_RESULT", { tool_name: name, tool_call_id: `${name}-1` });

const status = (messages: ChatMessage[], processing = true) =>
  renderHook(() => useChatStatus(messages, processing)).result.current;

describe("useChatStatus", () => {
  it("shows the default status when a run starts", () => {
    expect(status([row("USER", null)])).toMatchObject({ mainStatus: "Processing your request...", subStatus: null });
  });

  it("reads Working on it from an open task call, and never names agents", () => {
    const { mainStatus } = status([
      row("USER", null),
      call("task", { tool_input: { description: "x", subagent_type: "general-purpose" } }),
    ]);
    expect(mainStatus).toBe("Working on it...");
    expect(mainStatus).not.toMatch(/agent/i);
  });

  it("goes back to the default status when the task's result arrives", () => {
    const { mainStatus } = status([row("USER", null), call("task"), result("task")]);
    expect(mainStatus).toBe("Processing your request...");
  });

  it("takes the sub status from other calls' user_facing_msg, not from task", () => {
    expect(status([call("get_profile", { user_facing_msg: "Reading your profile" })]).subStatus).toBe(
      "Reading your profile"
    );
    expect(status([call("task", { user_facing_msg: "Delegating" })]).subStatus).toBeNull();
  });

  it("keeps reading new rows while streamed text that is never saved stays as the last row", () => {
    // Whitespace streamed before a tool call is trimmed away by the backend, so no AGENT row
    // replaces the streaming row: it stays last until the run ends.
    const streaming = { ...row("AGENT", null), id: "streaming-agent-message", content: "\n" };
    const user = row("USER", null);
    const first = call("get_cv_by_id", { user_facing_msg: "Reading your CV" });
    const second = call("get_profile", { user_facing_msg: "Reading your profile" });
    const { result: hook, rerender } = renderHook(({ messages }) => useChatStatus(messages, true), {
      initialProps: { messages: [user, streaming] },
    });

    rerender({ messages: [user, first, streaming] });
    expect(hook.current.subStatus).toBe("Reading your CV");

    rerender({ messages: [user, first, result("get_cv_by_id"), second, streaming] });
    expect(hook.current.subStatus).toBe("Reading your profile");
  });

  it("clears the sub status when a result arrives", () => {
    expect(
      status([call("get_profile", { user_facing_msg: "Reading your profile" }), result("get_profile")]).subStatus
    ).toBeNull();
  });

  it("ignores route_to: no waiting state, no main status from it", () => {
    const messages = [
      row("USER", null),
      call("route_to", { tool_input: { next: "wait_for_user" }, user_facing_msg: "Waiting for you" }),
    ];
    expect(status(messages)).toMatchObject({ mainStatus: "Processing your request..." });
  });

  it("shows nothing when the run is not processing", () => {
    expect(status([call("task")], false)).toEqual({ mainStatus: null, subStatus: null });
  });
});
