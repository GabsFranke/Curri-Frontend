import { renderHook, act } from "@testing-library/react";
import { useSmartScroll } from "../useSmartScroll";

describe("useSmartScroll", () => {
  it("should provide containerRef, scrollToBottom, and isAtBottom functions", () => {
    const { result } = renderHook(() => useSmartScroll());

    expect(result.current.containerRef).toBeDefined();
    expect(typeof result.current.scrollToBottom).toBe("function");
    expect(typeof result.current.isAtBottom).toBe("function");
  });

  it("should handle scrollToBottom without errors when container is not attached", () => {
    const { result } = renderHook(() => useSmartScroll());

    expect(() => {
      act(() => {
        result.current.scrollToBottom();
      });
    }).not.toThrow();
  });

  it("should handle isAtBottom correctly when container is not attached", () => {
    const { result } = renderHook(() => useSmartScroll());

    expect(() => {
      const isAtBottom = result.current.isAtBottom();
      expect(isAtBottom).toBe(true); // Should default to true
    }).not.toThrow();
  });
});
