import { act, renderHook } from "@testing-library/react";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useAskCurri } from "../useAskCurri";

jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));

const createSession = jest.fn().mockReturnValue({ sessionId: "new" });

beforeEach(() => {
  createSession.mockClear();
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1", createSessionWithInitialAction: createSession });
});

describe("useAskCurri", () => {
  it("starts a new chat even while another chat is open, and leaves the open chat's messages and chips alone", () => {
    const chip = { id: "cv-1", type: "cv" as const, label: "Backend CV", data: { cvId: "1" } };
    useChatContextStore.getState().addToContext(chip);
    const { result } = renderHook(() => useAskCurri());

    act(() => result.current("Improve the About Me section of my profile"));

    expect(createSession).toHaveBeenCalledTimes(1);
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({ target_agent_id: "supervisor", user_message: "Improve the About Me section of my profile" })
    );
    expect(useChatContextStore.getState().pendingMessage).toBeNull();
    expect(useChatContextStore.getState().items).toEqual([expect.objectContaining({ id: "cv-1" })]);
  });

  it("sends an empty context when it has none, so the chat's first message takes no chips", () => {
    const { result } = renderHook(() => useAskCurri());

    act(() => result.current("Improve the About Me section of my profile"));

    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ context: {} }));
  });

  it("starts one chat per request, so two requests are never merged", () => {
    const { result } = renderHook(() => useAskCurri());

    act(() => {
      result.current("Improve the Work Experience entry \"Dev, Acme\" in my profile");
      result.current("Improve the Education entry \"BSc, MIT\" in my profile");
    });

    expect(createSession).toHaveBeenCalledTimes(2);
    expect(createSession.mock.calls.map(([payload]) => payload.user_message)).toEqual([
      "Improve the Work Experience entry \"Dev, Acme\" in my profile",
      "Improve the Education entry \"BSc, MIT\" in my profile",
    ]);
  });

  it("sends the context as the new chat's first message context", () => {
    const context = { items: [{ type: "profile" as const, label: "About Me" }] };
    const { result } = renderHook(() => useAskCurri());

    act(() => result.current("Improve the About Me section of my profile", context));

    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ context }));
  });

  it("starts a chat when none is open", () => {
    useChatSessionStore.setState({ focusedSessionId: null });
    const { result } = renderHook(() => useAskCurri());

    act(() => result.current("Improve the About Me section of my profile"));

    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ user_message: "Improve the About Me section of my profile" }));
  });
});
