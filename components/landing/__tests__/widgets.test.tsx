import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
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

  it("shows the board's columns with their counts", () => {
    const { container } = renderThemed(<BoardWidget />);

    expect(container).toHaveTextContent("Applied2");
    expect(container).toHaveTextContent("Interview1");
    expect(container).toHaveTextContent("Offer0");
  });
});
