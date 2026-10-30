import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { HeroFieldCanvasProps } from "../HeroFieldCanvas";
import HeroField from "../HeroField";
import { REDUCED_MOTION_QUERY } from "../motion";

let mockCanvasLoaded = false;
let mockCanvasProps: HeroFieldCanvasProps | null = null;
jest.mock("../HeroFieldCanvas", () => {
  mockCanvasLoaded = true;
  return {
    __esModule: true,
    default: (props: HeroFieldCanvasProps) => {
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

const renderField = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <HeroField jobs={1200} pointer={{ current: { x: 0, y: 0 } }} />
    </ThemeProvider>
  );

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
    // A desktop window: jsdom's 1024 would build only the part of the field it sees.
    Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true });

    renderField();

    await waitFor(() => expect(mockCanvasProps).not.toBeNull());
    expect(loseContext).toHaveBeenCalledTimes(1);
    // One point per open job across the full field, each standing for one job.
    expect(mockCanvasProps?.points.life).toHaveLength(1200);
    expect(Math.max(...Array.from(mockCanvasProps?.points.position ?? [], Math.abs))).toBeLessThanOrEqual(16);
    expect(mockCanvasProps?.weight).toBe(1);
    expect(screen.queryByTestId("hero-field-fallback")).not.toBeInTheDocument();

    act(() => mockCanvasProps?.onContextLost());

    expect(screen.getByTestId("hero-field-fallback")).toBeInTheDocument();
  });
});
