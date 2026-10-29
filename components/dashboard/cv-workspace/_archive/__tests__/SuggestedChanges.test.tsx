import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import SuggestedChanges, { changeLabel } from "../SuggestedChanges";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("SuggestedChanges", () => {
  it("names where each change is and accepts or undoes it", () => {
    const onAccept = jest.fn();
    const onUndo = jest.fn();
    renderUi(
      <SuggestedChanges
        changes={[{ path: "experience.0.highlights.2", before: "Did things", after: "Cut load time by 40%" }]}
        onAccept={onAccept}
        onUndo={onUndo}
        onAcceptAll={jest.fn()}
      />
    );

    expect(screen.getByText("Work Experience 1 · highlights 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onAccept).toHaveBeenCalledWith("experience.0.highlights.2");
    expect(onUndo).toHaveBeenCalledWith("experience.0.highlights.2");
    expect(screen.getByRole("button", { name: "Undo" })).toHaveAccessibleDescription("Work Experience 1 · highlights 3");
  });

  it("labels a top-level field by its section", () => {
    expect(changeLabel("summary")).toBe("Professional Summary");
  });
});
