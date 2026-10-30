import { useChatSessionStore } from "../chatSessionStore";
import { useChatStore } from "../chatStore";

jest.mock("swr", () => ({ __esModule: true, default: jest.fn(), mutate: jest.fn() }));

beforeAll(() => {
  URL.createObjectURL = jest.fn((blob: Blob) => `blob:${(blob as File).name}`);
});

const lastUserMessage = (sessionId: string) => useChatStore.getState().sessions[sessionId].messages.at(-1);

describe("createSessionWithInitialAction", () => {
  it("shows the context the first message carries under it, like a normal send does", () => {
    const items = [{ type: "profile" as const, label: "About Me", section: "About Me" }];

    const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction({
      target_agent_id: "supervisor",
      user_message: "Improve the About Me section of my profile",
      context: { items },
    });

    expect(lastUserMessage(sessionId)?.metadata).toEqual({ contextItems: items });
  });

  it("carries no context metadata when the first message has none", () => {
    const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction({
      target_agent_id: "supervisor",
      user_message: "Hello",
    });

    expect(lastUserMessage(sessionId)?.metadata).toBeNull();
  });

  it("keeps the file and the files for the chat to send with the first message", () => {
    const file = new File(["x"], "a.png", { type: "image/png" });
    const files = [new File(["y"], "b.png", { type: "image/png" })];

    const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction(
      { target_agent_id: "design_coordinator", user_message: "Design this template." },
      file,
      files
    );

    expect(useChatSessionStore.getState().getInitialMessage(sessionId)).toEqual({
      payload: { target_agent_id: "design_coordinator", user_message: "Design this template." },
      file,
      files,
    });
  });

  it("shows the first message's files at once as local previews", () => {
    const files = [new File(["x"], "a.png", { type: "image/png" }), new File(["y"], "b.png", { type: "image/webp" })];

    const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction(
      { target_agent_id: "design_coordinator", user_message: "Design this template." },
      undefined,
      files
    );

    const metadata = lastUserMessage(sessionId)?.metadata as Record<string, unknown>;
    const previews = [
      expect.objectContaining({ type: "image", filename: "a.png", storageKey: "", tempUrl: "blob:a.png" }),
      expect.objectContaining({ type: "image", filename: "b.png", storageKey: "", tempUrl: "blob:b.png" }),
    ];
    expect(metadata.attachments).toEqual(previews);
    expect(metadata.attachment).toEqual(previews[0]);
    expect(metadata.fileName).toBe("a.png");
  });

  it("shows a single file the same way, before the files, with the context items", () => {
    const items = [{ type: "profile" as const, label: "About Me", section: "About Me" }];
    const file = new File(["x"], "cv.pdf", { type: "application/pdf" });

    const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction(
      { target_agent_id: "supervisor", user_message: "Import this", context: { items } },
      file,
      [new File(["y"], "b.png", { type: "image/png" })]
    );

    const metadata = lastUserMessage(sessionId)?.metadata as Record<string, unknown>;
    expect(metadata.contextItems).toEqual(items);
    expect((metadata.attachments as Array<{ filename: string; type: string }>).map((a) => [a.filename, a.type])).toEqual([
      ["cv.pdf", "pdf"],
      ["b.png", "image"],
    ]);
  });

  it("keeps the optimistic message, and shows no duplicate, when the stored one is read", () => {
    // The uuid is mocked to one id: start from no session.
    useChatStore.setState({ sessions: {} });
    const file = new File(["x"], "a.png", { type: "image/png" });
    const { sessionId } = useChatSessionStore.getState().createSessionWithInitialAction(
      { target_agent_id: "design_coordinator", user_message: "Design this template." },
      undefined,
      [file]
    );

    useChatStore.getState().setFetchedMessages(sessionId, [
      {
        id: "stored-1",
        role: "USER",
        content: "Design this template.",
        timestamp: "2026-10-29T12:00:00Z",
        agent_type: null,
        metadata: { attachment: { filename: "a.png" }, attachments: [{ filename: "a.png" }] },
      },
    ]);

    const users = useChatStore.getState().sessions[sessionId].messages.filter((message) => message.role === "USER");
    expect(users).toHaveLength(1);
    expect(users[0].id).toBe(`optimistic-${sessionId}`);
    expect((users[0].metadata as { attachments: Array<{ tempUrl: string }> }).attachments[0].tempUrl).toBe("blob:a.png");
  });
});
