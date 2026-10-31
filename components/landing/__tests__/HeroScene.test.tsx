/**
 * The hero scene: hidden from assistive tech (no headings inside), no fade
 * into the job already on screen, a fade between jobs that finishes even
 * when the scene leaves the view, and a scale (`--fit`) that fits it to its
 * column on narrow windows.
 */

import React from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import HeroScene from "../HeroScene";

const original = window.IntersectionObserver;
/** Reports the scene in or out of view, as the IntersectionObserver would. */
let report: (visible: boolean) => void = () => {};

beforeEach(() => {
  jest.useFakeTimers();
  window.IntersectionObserver = class {
    constructor(private readonly callback: IntersectionObserverCallback) {}
    observe() {
      report = (visible) =>
        this.callback([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      report(true);
    }
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  jest.useRealTimers();
  window.IntersectionObserver = original;
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
});

/** Makes every element report `width` as its clientWidth (jsdom has no layout). */
const setClientWidth = (width: number) =>
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => width });

/** Moves the fake clock on in 50ms steps, letting React render between them. */
const advance = async (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    await act(async () => {
      jest.advanceTimersByTime(50);
    });
  }
};

const renderScene = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <HeroScene />
    </ThemeProvider>
  );

const stage = (container: HTMLElement) => container.querySelector(".stage") as HTMLElement;

describe("HeroScene", () => {
  it("has no headings inside the hidden scene", () => {
    const { container } = renderScene();

    const scene = container.querySelector("[aria-hidden]") as HTMLElement;
    expect(scene.querySelectorAll("h1, h2, h3, h4, h5, h6")).toHaveLength(0);
    expect([...scene.querySelectorAll(".cv-h")].map((title) => title.textContent)).toEqual(["Summary", "Experience", "Skills"]);
  });

  it("starts on the job already shown without fading it out, and the next job's fade finishes out of view", async () => {
    const { container } = renderScene();

    // The first cycle starts 1.5s in: no fade into the job on screen.
    await advance(1700);
    expect(stage(container)).not.toHaveClass("swap");

    // Run to the second job's fade.
    let waited = 0;
    while (!stage(container).classList.contains("swap") && waited < 30000) {
      await advance(50);
      waited += 50;
    }
    expect(stage(container)).toHaveClass("swap");

    // The scene scrolls away mid-fade: the fade still ends, so it is never left faded.
    act(() => report(false));
    await advance(300);
    expect(stage(container)).not.toHaveClass("swap");
  });

  it("scales to its column's width over the design width, and a resize measures again", () => {
    setClientWidth(300);
    const { container } = renderScene();
    const scene = container.querySelector("[aria-hidden]") as HTMLElement;
    expect(scene.style.getPropertyValue("--fit")).toBe("0.5");
    expect(scene).toHaveAttribute("data-fitted");

    setClientWidth(390);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(scene.style.getPropertyValue("--fit")).toBe("0.65");
  });

  it("never scales up past the design width", () => {
    setClientWidth(900);
    const { container } = renderScene();

    expect((container.querySelector("[aria-hidden]") as HTMLElement).style.getPropertyValue("--fit")).toBe("1");
  });

  it("stays unfitted, so hidden below md, until its column has a width", () => {
    setClientWidth(0);
    const { container } = renderScene();
    const scene = container.querySelector("[aria-hidden]") as HTMLElement;

    expect(scene).not.toHaveAttribute("data-fitted");
    expect(scene.style.getPropertyValue("--fit")).toBe("");
  });
});
