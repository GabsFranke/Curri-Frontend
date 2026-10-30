import { STREAM_SUPERSEDED, useChatStore } from "../chatStore";

beforeEach(() => {
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "auto", "fast");
});

describe("chatStore streams", () => {
  it("closes a previous stream when a new one starts, marked as replaced", () => {
    const first = useChatStore.getState().initiateStream("s1");
    const second = useChatStore.getState().initiateStream("s1");

    expect(first.signal.aborted).toBe(true);
    expect(first.signal.reason).toBe(STREAM_SUPERSEDED);
    expect(second.signal.aborted).toBe(false);
  });

  it("stops only a running stream, and drops its unfinished text", () => {
    const controller = useChatStore.getState().initiateStream("s1");
    useChatStore.getState().updateSessionState("s1", { streamState: "streaming", streamingMessage: "Half a sent" });

    expect(useChatStore.getState().stopStream("s1")).toBe(true);
    expect(controller.signal.aborted).toBe(true);
    expect(useChatStore.getState().sessions["s1"]).toMatchObject({ streamState: "closed", streamingMessage: "" });

    // Nothing left to stop.
    expect(useChatStore.getState().stopStream("s1")).toBe(false);
  });

  it("does not stop a stream that already ended", () => {
    const controller = useChatStore.getState().initiateStream("s1");
    useChatStore.getState().updateSessionState("s1", { streamState: "closed" });

    expect(useChatStore.getState().stopStream("s1")).toBe(false);
    expect(controller.signal.aborted).toBe(false);
  });
});
