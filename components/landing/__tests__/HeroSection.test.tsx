import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import HeroSection from "../HeroSection";

jest.mock("../HeroField", () => ({ __esModule: true, default: () => null }));

const STATS = {
  jobs: 21509,
  companies: 1966,
  checkedAt: "2026-10-15T06:30:00.000Z",
  computedAt: "2026-10-15T20:00:00.000Z",
};

const renderHero = (boardStats: typeof STATS | null) =>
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
    expect(screen.getByText(/CVs from about/)).toHaveTextContent("CVs from about $0.46 · Every feature on every account");
  });

  it("links the board without a count when its stats are missing", () => {
    renderHero(null);

    expect(screen.getByRole("link", { name: /^Browse open jobs/ })).toHaveAttribute("href", "/jobs");
  });

  it("renders the base CV on the first paint", () => {
    renderHero(STATS);

    const cv = screen.getByTestId("hero-cv");
    expect(cv).toHaveTextContent("Maya Patel");
    expect(cv).toHaveTextContent("Developed 5+ client websites in React from Figma designs");
    expect(cv).toHaveTextContent("Keywords 2/6");
  });
});
