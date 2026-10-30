import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import RequirementChip from "../RequirementChip";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("RequirementChip", () => {
  it.each([
    ["met", "Met: React and TypeScript"],
    ["partial", "Partly met: React and TypeScript"],
    ["missing", "Missing: React and TypeScript"],
  ] as const)("names its %s status for screen readers", (status, text) => {
    const { container } = renderUi(<RequirementChip label="React and TypeScript" status={status} />);

    expect(container.firstChild).toHaveTextContent(text);
    expect(container.firstChild).toHaveAttribute("data-status", status);
  });

  it("shows the note after the label", () => {
    renderUi(<RequirementChip label="2+ years of frontend work" status="partial" note="you have 1.5" />);

    expect(screen.getByText(/you have 1\.5/)).toBeInTheDocument();
  });

  it("keeps its screen-reader label 1px wide, so it never widens the page", () => {
    renderUi(<RequirementChip label="React and TypeScript" status="met" />);

    // A bare `width: 1` in sx means 100%: the hidden label was as wide as the viewport and /dev/ui scrolled sideways.
    expect(screen.getByText("Met:")).toHaveStyle({ position: "absolute", width: "1px", height: "1px" });
  });
});
