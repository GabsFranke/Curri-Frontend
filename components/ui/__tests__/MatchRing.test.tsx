import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { MATCH_TIER_THRESHOLDS } from "@/lib/jobs/jobUtils";
import MatchRing, { getMatchTier } from "../MatchRing";

const theme = createAppTheme("dark");
const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe("getMatchTier", () => {
  it.each([
    [100, "Strong"],
    [80, "Strong"],
    [79, "Good"],
    [77, "Good"],
    [60, "Good"],
    [59, "Stretch"],
    [0, "Stretch"],
  ])("puts %i in %s", (score, tier) => {
    expect(getMatchTier(score)).toBe(tier);
  });
});

describe("getMatchTier and the match filter", () => {
  it("use the same thresholds", () => {
    expect(getMatchTier(MATCH_TIER_THRESHOLDS.strong)).toBe("Strong");
    expect(getMatchTier(MATCH_TIER_THRESHOLDS.strong - 1)).toBe("Good");
    expect(getMatchTier(MATCH_TIER_THRESHOLDS.moderate)).toBe("Good");
    expect(getMatchTier(MATCH_TIER_THRESHOLDS.moderate - 1)).toBe("Stretch");
  });
});

describe("MatchRing", () => {
  it.each([
    [86, "Strong match", theme.palette.success.main],
    [80, "Strong match", theme.palette.success.main],
    [77, "Good match", theme.palette.warning.main],
    [64, "Good match", theme.palette.warning.main],
    [60, "Good match", theme.palette.warning.main],
    [59, "Stretch", theme.palette.text.secondary],
    [38, "Stretch", theme.palette.text.secondary],
  ])("shows %i as %s in its colour", (score, label, color) => {
    const { container } = renderUi(<MatchRing score={score} />);

    expect(screen.getByRole("img", { name: `${score}% ${label}` })).toBeInTheDocument();
    expect(screen.getByText(String(score))).toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.querySelectorAll("circle")[1]).toHaveAttribute("stroke", color);
  });

  it("fills the ring in proportion to the score", () => {
    const { container } = renderUi(<MatchRing score={50} />);
    const circumference = 2 * Math.PI * 18;

    expect(container.querySelectorAll("circle")[1]).toHaveAttribute(
      "stroke-dasharray",
      `${(circumference / 2).toFixed(1)} ${circumference.toFixed(1)}`
    );
  });

  it("rounds and clamps the score to 0 to 100", () => {
    renderUi(
      <>
        <MatchRing score={120} />
        <MatchRing score={-5} />
        <MatchRing score={79.6} />
      </>
    );

    expect(screen.getByRole("img", { name: "100% Strong match" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "0% Stretch" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "80% Strong match" })).toBeInTheDocument();
  });
});
