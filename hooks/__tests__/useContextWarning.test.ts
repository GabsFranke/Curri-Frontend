/**
 * The context warning counts the prompt (cached tokens too) against the model's context window,
 * and leaves the reply limit out.
 */
import { renderHook } from "@testing-library/react";
import { useContextWarning } from "../useContextWarning";

let messages: unknown[] = [];

jest.mock("../useModelConfig", () => ({
  useModelConfig: () => ({ getModelById: () => ({ maxContextLength: 200000 }) }),
}));
jest.mock("@/store/chatStore", () => ({
  useChatStore: (select: (state: unknown) => unknown) => select({ sessions: { s1: { messages, model_group: "fast" } } }),
}));
jest.mock("../useCurrentSession", () => ({ useCurrentSession: () => "s1" }));
jest.mock("../useActiveModel", () => ({ useActiveModel: () => ({ modelId: "m1" }) }));

const rowWith = (metadata: Record<string, unknown>) => ({
  id: "a1",
  role: "AGENT",
  content: "Hi",
  timestamp: "2026-11-04T10:00:00Z",
  agent_type: null,
  metadata: { type: "agent_response", ...metadata },
});

describe("useContextWarning", () => {
  it("does not count the reply limit", () => {
    messages = [rowWith({ promptTokens: 1000, maxOutputTokens: 128000 })];

    const { result } = renderHook(() => useContextWarning());

    expect(result.current.showWarning).toBe(false);
    expect(result.current.percentage).toBe(0.5);
  });

  it("counts cached prompt tokens and warns past the threshold", () => {
    messages = [rowWith({ promptTokens: 100000, cacheReadTokens: 30000 })];

    const { result } = renderHook(() => useContextWarning());

    expect(result.current.showWarning).toBe(true);
    expect(result.current.percentage).toBe(65);
  });
});
