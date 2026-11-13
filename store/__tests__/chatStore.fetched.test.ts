import { useChatStore } from "../chatStore";
import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

const row = (id: string, role: ChatMessage["role"], content: string, metadata: ChatMessage["metadata"] = null): ChatMessage => ({
  id,
  role,
  content,
  timestamp: "2026-11-13T10:00:00Z",
  agent_type: null,
  metadata,
});
const file = (id: string, name: string): ChatMessage =>
  row(id, "USER", "", { fileName: name, attachment: { filename: name, type: "pdf" } });

const ids = () => useChatStore.getState().sessions["s1"].messages.map((m) => m.id);

beforeEach(() => {
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("s1", "fast");
});

describe("setFetchedMessages with an optimistic file message", () => {
  it("keeps a file sent in a chat with history at the end, not above the conversation", () => {
    const store = useChatStore.getState();
    store.setMessages("s1", [row("m1", "USER", "Hi"), row("m2", "AGENT", "Hello"), file("optimistic-1", "cv.pdf")]);

    store.setFetchedMessages("s1", [row("m1", "USER", "Hi"), row("m2", "AGENT", "Hello"), file("saved-1", "cv.pdf")]);

    expect(ids()).toEqual(["m1", "m2", "optimistic-1"]);
  });

  it("matches the latest saved file of that name and keeps older uploads with the same name", () => {
    const store = useChatStore.getState();
    store.setMessages("s1", [file("old", "cv.pdf"), row("m2", "AGENT", "Read it"), file("optimistic-1", "cv.pdf")]);

    store.setFetchedMessages("s1", [file("old", "cv.pdf"), row("m2", "AGENT", "Read it"), file("saved-2", "cv.pdf")]);

    expect(ids()).toEqual(["old", "m2", "optimistic-1"]);
  });

  it("puts a message the server has not saved yet after the saved ones", () => {
    const store = useChatStore.getState();
    store.setMessages("s1", [row("m1", "USER", "Hi"), file("optimistic-1", "new.pdf")]);

    store.setFetchedMessages("s1", [row("m1", "USER", "Hi"), row("m2", "AGENT", "Hello")]);

    expect(ids()).toEqual(["m1", "m2", "optimistic-1"]);
  });
});
