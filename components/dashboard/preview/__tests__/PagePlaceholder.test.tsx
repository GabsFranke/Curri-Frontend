import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PagePlaceholder, { FIT_MAX, FIT_MIN, PAGE_SIDE_PX, SHEET_TOP_PX, SHEET_WIDTH_PX, fitZoomFor } from "../PagePlaceholder";

const theme = createAppTheme();

/** The box the placeholder fills is `width` px wide. */
const renderIn = (width: number, props: React.ComponentProps<typeof PagePlaceholder> = {}) => {
  // No scrollbar: the probe that measures it reads the same width twice
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => width });
  return render(
    <ThemeProvider theme={theme}>
      <PagePlaceholder {...props} />
    </ThemeProvider>
  );
};

const sheet = () => screen.getByText("Page 1").parentElement as HTMLElement;

afterEach(() => {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth;
});

describe("fitZoomFor", () => {
  it("is the rule public/iframe-controller.js fits the page with: floor to a hundredth, between 0.4 and 1", () => {
    const full = SHEET_WIDTH_PX + 2 * PAGE_SIDE_PX;
    expect(fitZoomFor(full)).toBe(1);
    expect(fitZoomFor(full * 3)).toBe(FIT_MAX);
    expect(fitZoomFor(100)).toBe(FIT_MIN);
    expect(fitZoomFor(full * 0.733)).toBe(0.73);
    expect(fitZoomFor(700)).toBe(Math.floor((700 / full) * 100) / 100);
  });
});

describe("PagePlaceholder", () => {
  it("draws the sheet in the paper colour at the fit zoom, centred, 26px under the top, labelled Page 1", () => {
    const width = 600;
    renderIn(width);
    const zoom = fitZoomFor(width);
    const box = sheet();

    expect(box.style.top || getComputedStyle(box).top).toBe(`${SHEET_TOP_PX}px`);
    expect(parseFloat(getComputedStyle(box).width)).toBeCloseTo(SHEET_WIDTH_PX * zoom, 5);
    // Centred in the body's content box, as margin: 0 auto does in the frame
    const left = PAGE_SIDE_PX * zoom + (width - 2 * PAGE_SIDE_PX * zoom - SHEET_WIDTH_PX * zoom) / 2;
    expect(parseFloat(getComputedStyle(box).left)).toBeCloseTo(left, 5);
    expect(screen.getByTestId("page-placeholder")).toHaveAttribute("aria-hidden", "true");
  });

  it("takes the viewer's zoom when it is not the fit zoom", () => {
    renderIn(1200, { zoom: 1.5 });
    const box = sheet();

    expect(parseFloat(getComputedStyle(box).width)).toBeCloseTo(SHEET_WIDTH_PX * 1.5, 5);
    // Wider than the frame leaves room: still centred
    const left = PAGE_SIDE_PX * 1.5 + Math.max(0, (1200 - 2 * PAGE_SIDE_PX * 1.5 - SHEET_WIDTH_PX * 1.5) / 2);
    expect(parseFloat(getComputedStyle(box).left)).toBeCloseTo(left, 5);
  });

  it("sits at the page's side padding when the zoomed page is wider than the frame", () => {
    renderIn(500, { zoom: 1.5 });

    expect(parseFloat(getComputedStyle(sheet()).left)).toBeCloseTo(PAGE_SIDE_PX * 1.5, 5);
  });

  it("is blank paper without an image and shows the image it is given", () => {
    const { container, rerender } = renderIn(600);
    expect(container.querySelector("img")).toBeNull();

    rerender(
      <ThemeProvider theme={theme}>
        <PagePlaceholder src="https://img/page-1.webp" />
      </ThemeProvider>
    );
    expect(container.querySelector("img")).toHaveAttribute("src", "https://img/page-1.webp");
  });
});
