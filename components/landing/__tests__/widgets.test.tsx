import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import BoardWidget from "../widgets/BoardWidget";
import DiffWidget from "../widgets/DiffWidget";
import ImportWidget from "../widgets/ImportWidget";

const renderThemed = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme("dark")}>{ui}</ThemeProvider>);

describe("step widgets", () => {
  it("shows the filled profile on the first paint", () => {
    const { container } = renderThemed(<ImportWidget />);

    expect(container).toHaveTextContent("Junior Frontend Developer");
    expect(container).toHaveTextContent("+9 more");
    expect(container).toHaveTextContent("Found 12 skills · 2 roles · 2 schools");
  });

  it("opens on the tracked changes and switches tabs by click and arrow keys", () => {
    renderThemed(<DiffWidget />);

    expect(screen.getByRole("tab", { name: "Changes" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Implemented accessibility features achieving");

    fireEvent.click(screen.getByRole("tab", { name: "Tailored" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent(
      "Brought 5+ client sites to WCAG 2.1 AA with accessible React components"
    );

    fireEvent.keyDown(screen.getByRole("tab", { name: "Tailored" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent(
      "Implemented accessibility features achieving WCAG 2.1 AA compliance"
    );
  });

  it("keeps the tab panel mounted when the view changes, so focus on it stays", () => {
    renderThemed(<DiffWidget />);
    const panel = screen.getByRole("tabpanel");

    fireEvent.click(screen.getByRole("tab", { name: "Tailored" }));

    expect(screen.getByRole("tabpanel")).toBe(panel);
  });

  describe("stepping on its own", () => {
    const original = window.IntersectionObserver;

    beforeEach(() => {
      jest.useFakeTimers();
      // jsdom has no IntersectionObserver: report the widget in view.
      window.IntersectionObserver = class {
        constructor(private readonly report: IntersectionObserverCallback) {}
        observe() {
          this.report([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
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

    it("holds while focus is inside, then moves on", async () => {
      renderThemed(<DiffWidget />);

      act(() => screen.getByRole("tabpanel").focus());
      await advance(10000);
      expect(screen.getByRole("tab", { name: "Changes" })).toHaveAttribute("aria-selected", "true");

      act(() => screen.getByRole("tabpanel").blur());
      await advance(3600);
      expect(screen.getByRole("tab", { name: "Tailored" })).toHaveAttribute("aria-selected", "true");
    });
  });

  it("shows the board's columns with their counts", () => {
    const { container } = renderThemed(<BoardWidget />);

    expect(container).toHaveTextContent("Applied2");
    expect(container).toHaveTextContent("Interview1");
    expect(container).toHaveTextContent("Offer0");
  });
});
