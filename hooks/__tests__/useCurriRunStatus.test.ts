/**
 * How a chat session's run ended (`runOutcome`): done, stopped by the user, failed, or
 * still going.
 */
import { renderHook } from "@testing-library/react";
import { runOutcome, useCurriRunStatus } from "../useCurriRunStatus";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore, type SessionState } from "@/store/chatStore";
import { EMPTY_TURN_STREAM } from "@/lib/chat/turnStream";

const session = (streamState: SessionState["streamState"], abortController: AbortController | null) =>
  ({ streamState, abortController, messages: [], turnStream: EMPTY_TURN_STREAM }) as unknown as SessionState;

describe("runOutcome", () => {
  it("a run that closed by itself is done, with its abort controller or without one", () => {
    expect(runOutcome(session("closed", new AbortController()))).toBe("done");
    // Reconnected after a reload: this page never started it, so it has no abort controller.
    expect(runOutcome(session("closed", null))).toBe("done");
  });

  it("a run the user stopped reads as stopped", () => {
    useChatStore.setState((state) => ({
      sessions: { ...state.sessions, s1: session("streaming", new AbortController()) },
    }));
    expect(useChatStore.getState().stopStream("s1")).toBe(true);
    expect(runOutcome(useChatStore.getState().sessions.s1)).toBe("stopped");
  });

  it("an error or a dropped run failed; a run that goes on or never started has no outcome", () => {
    expect(runOutcome(session("error", new AbortController()))).toBe("failed");
    expect(runOutcome(session("streaming", new AbortController()))).toBeNull();
    expect(runOutcome(session("reconnecting", null))).toBeNull();
    expect(runOutcome(session("idle", null))).toBeNull();
    expect(runOutcome(undefined)).toBeNull();
  });
});

describe("useCurriRunStatus", () => {
  const rows = [
    { id: "u1", role: "USER", content: "Go", timestamp: "2026-10-29T10:00:00Z", agent_type: null, metadata: null },
    {
      id: "c1",
      role: "TOOL_CALL",
      content: "write_file",
      timestamp: "2026-10-29T10:00:01Z",
      agent_type: null,
      metadata: { type: "tool_call", tool_call_id: "a", tool_name: "write_file", tool_input: { file_path: "/templates/t1/sections/skills.hbs" } },
    },
  ];

  it("says what the running turn does now, and nothing while idle", () => {
    useChatSessionStore.setState({ activeSessionIds: ["s1"], focusedSessionId: "s1" });
    useChatStore.setState({ sessions: { s1: { streamState: "streaming", abortController: null, messages: rows } as unknown as SessionState } });
    expect(renderHook(() => useCurriRunStatus()).result.current).toEqual({ isRunning: true, label: "Writing the skills section" });

    useChatStore.setState({ sessions: { s1: { streamState: "closed", abortController: null, messages: rows } as unknown as SessionState } });
    expect(renderHook(() => useCurriRunStatus()).result.current).toEqual({ isRunning: false, label: null });
  });
});
