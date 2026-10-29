import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TutorialReset from "../TutorialReset";

const resetTutorial = jest.fn();
const startTour = jest.fn();

jest.mock("@/store/tutorial/tutorialStore", () => ({
  useTutorialStore: () => ({ resetTutorial, startTour, currentStep: "skipped" }),
}));

const renderReset = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <TutorialReset />
    </ThemeProvider>
  );

describe("TutorialReset", () => {
  it("shows the tutorial status", () => {
    renderReset();

    expect(screen.getByText("Skipped")).toBeInTheDocument();
  });

  it("starts the tour from an inline confirmation", () => {
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Restart tour" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("group", { name: "Restart interactive tour?" })).getByRole("button", { name: "Start tour" }));

    expect(startTour).toHaveBeenCalledWith("onboarding");
    expect(screen.queryByRole("group", { name: "Restart interactive tour?" })).not.toBeInTheDocument();
  });

  it("resets the tutorial from an inline confirmation and says so", () => {
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Reset tutorial" }));
    const confirm = screen.getByRole("group", { name: "Reset tutorial?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Reset tutorial" }));

    expect(resetTutorial).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Tutorial has been reset successfully/)).toBeInTheDocument();
  });

  it("closes a confirmation with Cancel", () => {
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Reset tutorial" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("group", { name: "Reset tutorial?" })).not.toBeInTheDocument();
    expect(resetTutorial).not.toHaveBeenCalled();
  });
});
