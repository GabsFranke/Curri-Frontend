import { act, renderHook } from "@testing-library/react";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useAskCurri } from "../useAskCurri";

jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));

beforeEach(() => {
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
});

describe("useAskCurri", () => {
  it("sends a request through the open chat", () => {
    const { result } = renderHook(() => useAskCurri());

    act(() => result.current("Improve the Work Experience entry \"Dev, Acme\" in my profile"));

    expect(useChatContextStore.getState().pendingMessage).toBe("Improve the Work Experience entry \"Dev, Acme\" in my profile");
  });

  it("joins a second request to one still waiting for Curri, so neither is lost", () => {
    const { result } = renderHook(() => useAskCurri());

    act(() => {
      result.current("Improve the Work Experience entry \"Dev, Acme\" in my profile");
      result.current("Improve the Education entry \"BSc, MIT\" in my profile");
    });

    expect(useChatContextStore.getState().pendingMessage).toBe(
      "Improve the Work Experience entry \"Dev, Acme\" in my profile\n\nImprove the Education entry \"BSc, MIT\" in my profile"
    );
  });

  it("starts a chat when none is open", () => {
    const createSession = jest.fn();
    useChatSessionStore.setState({ focusedSessionId: null, createSessionWithInitialAction: createSession });
    const { result } = renderHook(() => useAskCurri());

    act(() => result.current("Improve the About Me section of my profile"));

    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ user_message: "Improve the About Me section of my profile" }));
  });
});
