import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { BoardStats } from "@/types/jobs.types";
import { isGlobeDragStart } from "../globe/globeDrag";
import type { HeroFieldProps } from "../HeroField";
import HeroSection from "../HeroSection";

let mockFieldProps: HeroFieldProps | null = null;
jest.mock("../HeroField", () => ({
  __esModule: true,
  default: (props: HeroFieldProps) => {
    mockFieldProps = props;
    return null;
  },
}));

let mockBrowserStats: BoardStats | undefined;
const mockUseBoardStats = jest.fn((enabled?: boolean) => (enabled === false ? undefined : mockBrowserStats));
jest.mock("@/components/dashboard/views/jobs-for-you/hooks/useBoardStats", () => ({
  useBoardStats: (enabled?: boolean) => mockUseBoardStats(enabled),
}));

const STATS: BoardStats = {
  jobs: 21509,
  companies: 1966,
  checkedAt: "2026-10-15T06:30:00.000Z",
  computedAt: "2026-10-15T20:00:00.000Z",
};

beforeEach(() => {
  mockFieldProps = null;
  mockBrowserStats = undefined;
  mockUseBoardStats.mockClear();
});

const renderHero = (boardStats: BoardStats | null) =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <HeroSection boardStats={boardStats} />
    </ThemeProvider>
  );

describe("HeroSection", () => {
  it("shows the title, the sign-up button and the board's real job count", () => {
    renderHero(STATS);

    // The eyebrow's keywords are part of the heading. A non-breaking space keeps "to." off a line of its own.
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "AI resume builder + free job board A resume tailored to every job you apply to."
    );
    expect(screen.getByRole("link", { name: "Start free with $5 credit" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
    expect(screen.getByRole("link", { name: /Browse 21,509 open jobs/ })).toHaveAttribute("href", "/jobs");
    expect(screen.getByText(/CVs from about/)).toHaveTextContent("CVs from about $0.35 · Every feature on every account");
  });

  it("links the board without a count when its stats are missing", () => {
    renderHero(null);

    expect(screen.getByRole("link", { name: /^Browse open jobs/ })).toHaveAttribute("href", "/jobs");
  });

  it("gives the globe the page's stats when they carry the countries, and asks the browser for nothing", () => {
    renderHero({ ...STATS, countries: { US: 20000 }, placeless: 1509 });

    expect(mockUseBoardStats).toHaveBeenLastCalledWith(false);
    expect(mockFieldProps).toMatchObject({ jobs: 21509, countries: { US: 20000 }, placeless: 1509 });
  });

  it("gives the field the hero section as the area whose drags turn the globe", () => {
    const { container } = renderHero(STATS);

    expect(mockFieldProps?.dragArea?.current).toBe(container.querySelector("section"));
  });

  it("starts a globe drag from the text and the scene, and keeps the links for clicking", () => {
    renderHero(STATS);

    expect(isGlobeDragStart(screen.getByRole("heading", { level: 1 }))).toBe(true);
    expect(isGlobeDragStart(screen.getByText(/Paste a job posting/))).toBe(true);
    expect(isGlobeDragStart(screen.getByText(/CVs from about/))).toBe(true);
    expect(isGlobeDragStart(screen.getByTestId("hero-cv"))).toBe(true);
    expect(isGlobeDragStart(screen.getByRole("link", { name: /Browse 21,509 open jobs/ }))).toBe(false);
    expect(isGlobeDragStart(screen.getByRole("link", { name: /Start free/ }))).toBe(false);
  });

  it("does not select the text under a drag", () => {
    const { container } = renderHero(STATS);

    expect(getComputedStyle(container.querySelector("section")!).getPropertyValue("user-select")).toBe("none");
  });

  it.each([
    ["without countries (an old page)", STATS],
    ["missing", null],
  ])("uses the browser's stats when the page's are %s", (_label, pageStats) => {
    mockBrowserStats = { ...STATS, jobs: 30000, countries: { DE: 25000 }, placeless: 5000 };

    renderHero(pageStats);

    expect(mockUseBoardStats).toHaveBeenLastCalledWith(true);
    expect(mockFieldProps).toMatchObject({ jobs: 30000, countries: { DE: 25000 }, placeless: 5000 });
    expect(screen.getByRole("link", { name: /Browse 30,000 open jobs/ })).toBeInTheDocument();
  });

  it("renders the base CV on the first paint", () => {
    renderHero(STATS);

    const cv = screen.getByTestId("hero-cv");
    expect(cv).toHaveTextContent("Maya Patel");
    expect(cv).toHaveTextContent("Developed 5+ client websites in React from Figma designs");
    expect(cv).toHaveTextContent("Keywords 2/6");
  });

  describe("scroll tilt", () => {
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;

    const setWindow = (width: number) => {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    };

    /** Renders the hero, then puts the scene box's middle at a quarter of the window's height. */
    const renderScrollable = () => {
      const view = renderHero(STATS);
      const stage = view.container.querySelector(".stage") as HTMLElement;
      (stage.parentElement as HTMLElement).getBoundingClientRect = () =>
        ({ top: 0, height: 400 }) as DOMRect;
      return { ...view, stage };
    };

    const scroll = () => {
      act(() => {
        window.dispatchEvent(new Event("scroll"));
        jest.advanceTimersByTime(20);
      });
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: originalHeight });
      delete (window as { matchMedia?: unknown }).matchMedia;
    });

    it("tilts the stage from where the scene sits in the window on a narrow window", () => {
      setWindow(390);
      const { stage } = renderScrollable();

      scroll();

      // The scene's middle is at a quarter of the window: p = 0.25.
      expect(stage.style.getPropertyValue("--ry")).toBe("-6.00deg");
      expect(stage.style.getPropertyValue("--rx")).toBe("4.50deg");
    });

    it("leaves the tilt to the pointer on a wide window", () => {
      setWindow(1200);
      const { stage } = renderScrollable();

      scroll();

      expect(stage.style.getPropertyValue("--ry")).toBe("");
      expect(stage.style.getPropertyValue("--rx")).toBe("");
    });

    it("ignores the scroll with reduced motion", () => {
      setWindow(390);
      window.matchMedia = jest.fn((query: string) => ({
        matches: true,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      })) as unknown as typeof window.matchMedia;
      const { stage } = renderScrollable();

      scroll();

      expect(stage.style.getPropertyValue("--ry")).toBe("");
      expect(stage.style.getPropertyValue("--rx")).toBe("");
    });

    it("keeps the scroll tilt when a touch's pointer leaves on a narrow window", () => {
      setWindow(390);
      const { container, stage } = renderScrollable();
      scroll();

      fireEvent.pointerLeave(container.querySelector("section") as HTMLElement);

      expect(stage.style.getPropertyValue("--ry")).toBe("-6.00deg");
      expect(stage.style.getPropertyValue("--rx")).toBe("4.50deg");
    });

    it("clears the scroll tilt when a resize makes the window wide", () => {
      setWindow(390);
      const { stage } = renderScrollable();
      scroll();

      setWindow(1200);
      act(() => {
        window.dispatchEvent(new Event("resize"));
        jest.advanceTimersByTime(20);
      });

      expect(stage.style.getPropertyValue("--ry")).toBe("");
      expect(stage.style.getPropertyValue("--rx")).toBe("");
    });
  });
});
