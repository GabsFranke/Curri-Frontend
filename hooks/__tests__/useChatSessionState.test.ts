import { act, renderHook } from "@testing-library/react";
import { useChatStore } from "@/store/chatStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useChatSessionState } from "../useChatSessionState";

beforeEach(() => {
  useChatStore.setState({ sessions: {} });
  useUserSettingsStore.setState({ thinkingLevels: {} });
  localStorage.clear();
  useChatStore.getState().createNewSession("s1", "quality");
  useChatStore.getState().setQualityModel("s1", "model-q");
  useChatStore.getState().setFastModel("s1", "model-f");
});

describe("useChatSessionState best model", () => {
  it("exposes the session's Best model and follows it when the group is best", () => {
    useChatStore.getState().setBestModel("s1", "model-b");
    const { result } = renderHook(() => useChatSessionState("s1"));
    expect(result.current.bestModelId).toBe("model-b");

    act(() => result.current.setModelGroup("best"));
    act(() => result.current.setThinkingLevel("xhigh"));
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({ "model-b": "xhigh" });
  });

  it("sets the Best model of the session", () => {
    const { result } = renderHook(() => useChatSessionState("s1"));
    act(() => result.current.setBestModel("model-b2"));
    expect(result.current.bestModelId).toBe("model-b2");
  });
});

describe("useChatSessionState thinking level", () => {
  it("is undefined (the model's default) until one is chosen", () => {
    const { result } = renderHook(() => useChatSessionState("s1"));
    expect(result.current.thinkingLevel).toBeUndefined();
  });

  it("is kept for the active model and written to the settings", () => {
    const { result } = renderHook(() => useChatSessionState("s1"));
    act(() => result.current.setThinkingLevel("max"));
    expect(result.current.thinkingLevel).toBe("max");
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({ "model-q": "max" });
  });

  it("follows the model: each one has its own level", () => {
    const { result } = renderHook(() => useChatSessionState("s1"));
    act(() => result.current.setThinkingLevel("max"));
    act(() => result.current.setModelGroup("fast"));
    expect(result.current.thinkingLevel).toBeUndefined();
    act(() => result.current.setThinkingLevel("low"));
    act(() => result.current.setModelGroup("quality"));
    expect(result.current.thinkingLevel).toBe("max");
  });

  it("is the same in a new chat", () => {
    useUserSettingsStore.getState().setThinkingLevel("model-q", "xhigh");
    useChatStore.getState().createNewSession("s2", "quality");
    useChatStore.getState().setQualityModel("s2", "model-q");
    const { result } = renderHook(() => useChatSessionState("s2"));
    expect(result.current.thinkingLevel).toBe("xhigh");
  });

  it("clears the choice when set to undefined", () => {
    useUserSettingsStore.getState().setThinkingLevel("model-q", "high");
    const { result } = renderHook(() => useChatSessionState("s1"));
    act(() => result.current.setThinkingLevel(undefined));
    expect(result.current.thinkingLevel).toBeUndefined();
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({});
  });

  it("stores nothing while the chat has no model yet", () => {
    useChatStore.getState().createNewSession("s3", "quality");
    const { result } = renderHook(() => useChatSessionState("s3"));
    act(() => result.current.setThinkingLevel("low"));
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({});
  });
});
