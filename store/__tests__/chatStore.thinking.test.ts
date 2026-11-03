import { useChatStore } from "../chatStore";
import { selectLiveReasoning } from "../chat/selectors";

const session = () => useChatStore.getState().sessions["s1"];

beforeEach(() => {
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
});

describe("chatStore thinking level", () => {
  it("starts on the model's default (undefined) and keeps what is set", () => {
    expect(session().thinkingLevel).toBeUndefined();
    useChatStore.getState().setThinkingLevel("s1", "max");
    expect(session().thinkingLevel).toBe("max");
    useChatStore.getState().setThinkingLevel("s1", undefined);
    expect(session().thinkingLevel).toBeUndefined();
  });

  it("creates the session when it is not there yet", () => {
    useChatStore.getState().setThinkingLevel("s2", "low");
    expect(useChatStore.getState().sessions["s2"].thinkingLevel).toBe("low");
  });

  it("keeps the level when a new stream re-creates the session", () => {
    useChatStore.getState().setThinkingLevel("s1", "xhigh");
    useChatStore.getState().initiateStream("s1");
    expect(session().thinkingLevel).toBe("xhigh");
  });
});

describe("chatStore live reasoning", () => {
  it("is read through the selector, empty by default", () => {
    expect(selectLiveReasoning("s1")(useChatStore.getState())).toBe("");
    useChatStore.getState().updateSessionState("s1", { liveReasoning: "Thinking about it" });
    expect(selectLiveReasoning("s1")(useChatStore.getState())).toBe("Thinking about it");
  });

  it("clears when a new stream replaces the run", () => {
    useChatStore.getState().updateSessionState("s1", { liveReasoning: "old" });
    useChatStore.getState().initiateStream("s1");
    expect(session().liveReasoning).toBe("");
  });

  it("clears when the run is stopped", () => {
    useChatStore.getState().initiateStream("s1");
    useChatStore.getState().updateSessionState("s1", { streamState: "streaming", liveReasoning: "half a thought" });
    expect(useChatStore.getState().stopStream("s1")).toBe(true);
    expect(session().liveReasoning).toBe("");
  });
});
