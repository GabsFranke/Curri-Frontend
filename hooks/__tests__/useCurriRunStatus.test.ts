/**
 * How a chat session's run ended (`runOutcome`): done, stopped by the user, failed, or
 * still going.
 */
import { runOutcome } from "../useCurriRunStatus";
import { useChatStore, type SessionState } from "@/store/chatStore";

const session = (streamState: SessionState["streamState"], abortController: AbortController | null) =>
  ({ streamState, abortController, messages: [] }) as unknown as SessionState;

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
