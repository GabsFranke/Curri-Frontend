import { useChatSessionStore } from "../chatSessionStore";
import { useChatStore } from "../chatStore";

jest.mock("swr", () => ({ __esModule: true, default: jest.fn(), mutate: jest.fn() }));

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
});
