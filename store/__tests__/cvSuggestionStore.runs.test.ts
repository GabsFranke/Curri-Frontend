/**
 * Which run wrote a CV (`wrote`, keyed per run with `runKey`), and a write that lands
 * after its run ended.
 */
import { runKey, useCvSuggestionStore } from "../cvSuggestionStore";
import { useChatStore, type SessionState } from "@/store/chatStore";

const setSession = (streamState: SessionState["streamState"], abortController: AbortController | null) =>
  useChatStore.setState((state) => ({
    sessions: { ...state.sessions, s1: { streamState, abortController, messages: [] } as unknown as SessionState },
  }));

const FILLED = { summary: "Frontend developer" };

beforeEach(() => {
  useCvSuggestionStore.setState({ byCv: {}, parked: {}, writing: {}, runs: {}, wrote: {} });
  useChatStore.setState({ sessions: {} });
});

describe("the run that wrote a CV", () => {
  it("is the run, not the chat: a later run of the same chat is another one", () => {
    const first = new AbortController();
    setSession("streaming", first);
    useCvSuggestionStore.getState().record("cv-1", FILLED, { summary: "Tailored" }, "s1");
    const firstRun = useCvSuggestionStore.getState().wrote["cv-1"];
    expect(firstRun).toBe(runKey("s1"));

    // Stopped: the aborted controller stays, so the run is still the same one.
    first.abort();
    setSession("closed", first);
    expect(runKey("s1")).toBe(firstRun);

    // The chat runs again: a new controller, a new run, which has written nothing.
    setSession("streaming", new AbortController());
    expect(runKey("s1")).not.toBe(firstRun);
    expect(useCvSuggestionStore.getState().wrote["cv-1"]).not.toBe(runKey("s1"));
  });

  it("a write on a blank CV after its run ended counts, but the CV doesn't read as being written again", () => {
    setSession("closed", new AbortController());
    useCvSuggestionStore.getState().record("cv-1", {}, FILLED, "s1");

    expect(useCvSuggestionStore.getState().writing["cv-1"]).toBeUndefined();
    expect(useCvSuggestionStore.getState().wrote["cv-1"]).toBe(runKey("s1"));
  });

  it("a write on a blank CV while its run goes on marks the CV as being written", () => {
    setSession("streaming", new AbortController());
    useCvSuggestionStore.getState().record("cv-1", {}, FILLED, "s1");

    expect(useCvSuggestionStore.getState().writing["cv-1"]).toBe("s1");
  });
});
