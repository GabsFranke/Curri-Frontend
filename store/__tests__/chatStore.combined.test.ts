import { useChatStore, selectCombinedMessages } from "../chatStore";
import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

const row = (id: string, role: ChatMessage["role"], content: string): ChatMessage => ({
  id,
  role,
  content,
  timestamp: "2026-11-03T10:00:00Z",
  agent_type: null,
  metadata: null,
});

const combined = (sessionId = "s1") => selectCombinedMessages(useChatStore.getState(), sessionId);

beforeEach(() => {
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
  useChatStore.getState().createNewSession("s2", "fast");
});

describe("selectCombinedMessages", () => {
  it("returns the rows themselves when nothing streams", () => {
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    expect(combined()).toBe(useChatStore.getState().sessions["s1"].messages);
  });

  it("appends the streamed text as Curri's message", () => {
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    useChatStore.getState().updateSessionState("s1", { streamingMessage: "Hello" });
    expect(combined().map((m) => [m.id, m.role, m.content])).toEqual([
      ["u1", "USER", "Hi"],
      ["streaming-agent-message", "AGENT", "Hello"],
    ]);
  });

  it("follows the text as it grows and drops it when it is cleared", () => {
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    for (const text of ["He", "Hel", "Hello"]) {
      useChatStore.getState().updateSessionState("s1", { streamingMessage: text });
      expect(combined().at(-1)?.content).toBe(text);
    }
    useChatStore.getState().updateSessionState("s1", { streamingMessage: "" });
    expect(combined()).toHaveLength(1);
  });

  it("keeps the same array when the rows are replaced by equal ones", () => {
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    useChatStore.getState().updateSessionState("s1", { streamingMessage: "Hello" });
    const first = combined();
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    expect(combined()).toBe(first);
  });

  it("returns a new array when a row changed under the same text", () => {
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    useChatStore.getState().updateSessionState("s1", { streamingMessage: "Hello" });
    const first = combined();
    useChatStore.getState().setMessages("s1", [row("u9", "USER", "Other")]);
    expect(combined()).not.toBe(first);
    expect(combined()[0].id).toBe("u9");
  });

  it("keeps sessions apart, even with the same row count and text", () => {
    useChatStore.getState().setMessages("s1", [row("a", "USER", "One")]);
    useChatStore.getState().setMessages("s2", [row("b", "USER", "Two")]);
    useChatStore.getState().updateSessionState("s1", { streamingMessage: "Same" });
    useChatStore.getState().updateSessionState("s2", { streamingMessage: "Same" });
    expect(combined("s1")[0].id).toBe("a");
    expect(combined("s2")[0].id).toBe("b");
    expect(combined("s1")[0].id).toBe("a");
  });

  it("returns the right rows after many frames of growing text", () => {
    useChatStore.getState().setMessages("s1", [row("u1", "USER", "Hi")]);
    let text = "";
    for (let frame = 0; frame < 500; frame++) {
      text += "word ";
      useChatStore.getState().updateSessionState("s1", { streamingMessage: text });
      expect(combined().at(-1)?.content).toBe(text);
    }
    useChatStore.getState().updateSessionState("s1", { streamingMessage: "" });
    expect(combined()).toBe(useChatStore.getState().sessions["s1"].messages);
  });

  it("returns the new rows when the list grows without streamed text", () => {
    useChatStore.getState().setMessages("s1", []);
    expect(combined()).toEqual([]);
    useChatStore.getState().addMessage("s1", row("u1", "USER", "Hi"));
    expect(combined().map((m) => m.id)).toEqual(["u1"]);
    useChatStore.getState().addMessage("s1", row("t1", "TOOL_CALL", ""));
    expect(combined().map((m) => m.id)).toEqual(["u1", "t1"]);
  });

  it("shows a saved chat's rows once they load", () => {
    expect(combined()).toEqual([]);
    useChatStore.getState().setFetchedMessages("s1", [row("u1", "USER", "Hi"), row("a1", "AGENT", "Hello")]);
    expect(combined().map((m) => m.id)).toEqual(["u1", "a1"]);
  });
});
