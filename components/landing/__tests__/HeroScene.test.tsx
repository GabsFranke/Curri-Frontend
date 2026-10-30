/**
 * The hero scene: hidden from assistive tech (no headings inside), no fade
 * into the job already on screen, and a fade between jobs that finishes even
 * when the scene leaves the view.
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
});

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
});
