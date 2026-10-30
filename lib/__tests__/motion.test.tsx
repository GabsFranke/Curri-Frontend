import { renderHook } from "@testing-library/react";
import { REDUCED_MOTION, REDUCED_MOTION_QUERY, animate, usePrefersReducedMotion } from "../motion";

afterEach(() => {
  delete (Element.prototype as Partial<Element>).animate;
  // @ts-expect-error jsdom has no matchMedia: back to none
  delete window.matchMedia;
});

describe("animate", () => {
  it("returns null where the Web Animations API is missing", () => {
    expect(animate(document.createElement("div"), [{ opacity: 0 }], { duration: 10 })).toBeNull();
  });

  it("plays the animation where it exists", () => {
    const playing = { cancel: jest.fn() };
    const stub = jest.fn(() => playing);
    Object.defineProperty(Element.prototype, "animate", { configurable: true, writable: true, value: stub });
    const element = document.createElement("div");

    expect(animate(element, [{ opacity: 0 }], { duration: 10 })).toBe(playing);
    expect(stub).toHaveBeenCalledWith([{ opacity: 0 }], { duration: 10 });
  });
});

describe("usePrefersReducedMotion", () => {
  it("is false where matchMedia is missing", () => {
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(false);
  });

  it("follows the reduced motion query", () => {
    window.matchMedia = jest.fn((query: string) => ({
      matches: query === REDUCED_MOTION_QUERY,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })) as unknown as typeof window.matchMedia;

    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(true);
    expect(REDUCED_MOTION).toBe(`@media ${REDUCED_MOTION_QUERY}`);
  });
});
