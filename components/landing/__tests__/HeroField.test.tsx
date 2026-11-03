import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { HeroGlobeCanvasProps } from "../HeroGlobeCanvas";
import HeroField from "../HeroField";
import { REDUCED_MOTION_QUERY } from "../motion";

let mockCanvasLoaded = false;
let mockCanvasProps: HeroGlobeCanvasProps | null = null;
jest.mock("../HeroGlobeCanvas", () => {
  mockCanvasLoaded = true;
  return {
    __esModule: true,
    default: (props: HeroGlobeCanvasProps) => {
      mockCanvasProps = props;
      return null;
    },
  };
});
jest.mock("three", () => {
  throw new Error("three must not load without WebGL");
});

let reducedMotion = false;
const loseContext = jest.fn();
const getContext = jest.fn(() => ({ getExtension: (name: string) => (name === "WEBGL_lose_context" ? { loseContext } : null) }));
const originalGetContext = HTMLCanvasElement.prototype.getContext;

/** A browser with WebGL (jsdom has none). */
function withWebGL() {
  Object.defineProperty(window, "WebGLRenderingContext", { value: function WebGLRenderingContext() {}, configurable: true });
  HTMLCanvasElement.prototype.getContext = getContext as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

beforeEach(() => {
  reducedMotion = false;
  mockCanvasProps = null;
  jest.clearAllMocks();
  window.matchMedia = jest.fn((query: string) => ({
    matches: reducedMotion && query === REDUCED_MOTION_QUERY,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  Object.defineProperty(window, "innerWidth", { value: 1024, configurable: true });
  delete (window as { WebGLRenderingContext?: unknown }).WebGLRenderingContext;
  HTMLCanvasElement.prototype.getContext = originalGetContext;
});

type FieldProps = { jobs?: number; countries?: Record<string, number>; placeless?: number; dragArea?: React.RefObject<HTMLElement | null> };
const POINTER = { current: { x: 0, y: 0 } };
const field = (props: FieldProps) => (
  <ThemeProvider theme={createAppTheme("dark")}>
    <HeroField jobs={1200} pointer={POINTER} {...props} />
  </ThemeProvider>
);
const renderField = (props: FieldProps = {}) => render(field(props));

// In this order: the canvas module, once loaded, stays loaded for the file.
describe("HeroField", () => {
  it("shows the static fallback without WebGL and never loads the canvas module or three", async () => {
    renderField();

    expect(await screen.findByTestId("hero-field-fallback")).toBeInTheDocument();
    expect(mockCanvasLoaded).toBe(false);
  });

  it("shows the static fallback with reduced motion, without even probing WebGL or loading the canvas", async () => {
    withWebGL();
    reducedMotion = true;

    renderField();

    expect(await screen.findByTestId("hero-field-fallback")).toBeInTheDocument();
    expect(getContext).not.toHaveBeenCalled();
    expect(mockCanvasLoaded).toBe(false);
  });

  it("loads the canvas with the points built, releases the probe context, and falls back when the context is lost", async () => {
    withWebGL();
    Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true });

    renderField();

    await waitFor(() => expect(mockCanvasProps).not.toBeNull());
    expect(loseContext).toHaveBeenCalledTimes(1);
    // One point per open job across the full field, each standing for one job.
    expect(mockCanvasProps?.points.life).toHaveLength(1200);
    expect(Math.max(...Array.from(mockCanvasProps?.points.position ?? [], Math.abs))).toBeLessThanOrEqual(16);
    expect(mockCanvasProps?.weight).toBe(1);
    // No counts from the board: the canvas draws the land only.
    expect(mockCanvasProps?.counts).toBeUndefined();
    expect(screen.queryByTestId("hero-field-fallback")).not.toBeInTheDocument();

    act(() => mockCanvasProps?.onContextLost());

    expect(screen.getByTestId("hero-field-fallback")).toBeInTheDocument();
  });

  it("passes the board's counts to the canvas, and builds the whole field on a phone too", async () => {
    withWebGL();
    Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });

    renderField({ countries: { US: 700, DE: 300 }, placeless: 200 });

    await waitFor(() => expect(mockCanvasProps).not.toBeNull());
    expect(mockCanvasProps?.counts).toEqual({ countries: { US: 700, DE: 300 }, placeless: 200 });
    // A phone gets the whole sphere: every job a point, spread across the field's full width.
    expect(mockCanvasProps?.points.life).toHaveLength(1200);
    expect(Math.max(...Array.from(mockCanvasProps?.points.position ?? [], Math.abs))).toBeGreaterThan(10);
  });

  it("hands the drag area to the canvas, which turns the globe with it", async () => {
    withWebGL();
    const dragArea = { current: document.createElement("section") };

    renderField({ dragArea });

    await waitFor(() => expect(mockCanvasProps).not.toBeNull());
    expect(mockCanvasProps?.dragArea).toBe(dragArea);
  });

  it("rebuilds the points when newer stats bring the counts, without probing WebGL again", async () => {
    withWebGL();
    Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true });
    const { rerender } = renderField();
    await waitFor(() => expect(mockCanvasProps).not.toBeNull());
    expect(mockCanvasProps?.counts).toBeUndefined();

    rerender(field({ jobs: 1500, countries: { US: 700, DE: 300 }, placeless: 500 }));

    // The points and the counts reach the canvas together.
    await waitFor(() => expect(mockCanvasProps?.points.life).toHaveLength(1500));
    expect(mockCanvasProps?.counts).toEqual({ countries: { US: 700, DE: 300 }, placeless: 500 });
    expect(getContext).toHaveBeenCalledTimes(1);
  });
});
