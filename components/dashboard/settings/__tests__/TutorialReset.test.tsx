import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TutorialReset from "../TutorialReset";

const resetTutorial = jest.fn().mockResolvedValue(true);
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

  it("resets the tutorial from an inline confirmation and says so", async () => {
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Reset tutorial" }));
    const confirm = screen.getByRole("group", { name: "Reset tutorial?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Reset tutorial" }));

    expect(resetTutorial).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Tutorial has been reset successfully/)).toBeInTheDocument();
  });

  it("says the reset failed when the progress could not be saved", async () => {
    resetTutorial.mockResolvedValueOnce(false);
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Reset tutorial" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Reset tutorial?" })).getByRole("button", { name: "Reset tutorial" }));

    expect(await screen.findByText("Failed to reset tutorial. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText(/Tutorial has been reset successfully/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled());
    error.mockRestore();
  });

  it("closes a confirmation with Cancel", () => {
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Reset tutorial" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("group", { name: "Reset tutorial?" })).not.toBeInTheDocument();
    expect(resetTutorial).not.toHaveBeenCalled();
  });

  it("closes on Escape and puts focus back on the button that opened it", () => {
    renderReset();

    fireEvent.click(screen.getByRole("button", { name: "Restart tour" }));
    const confirm = screen.getByRole("group", { name: "Restart interactive tour?" });
    expect(within(confirm).getByRole("button", { name: "Start tour" })).toHaveFocus();
    fireEvent.keyDown(confirm, { key: "Escape" });

    expect(confirm).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restart tour" })).toHaveFocus();
  });

  it("keeps a confirmation opened after a reset open past the reset's delayed close", async () => {
    jest.useFakeTimers();
    try {
      renderReset();
      fireEvent.click(screen.getByRole("button", { name: "Reset tutorial" }));
      fireEvent.click(within(screen.getByRole("group", { name: "Reset tutorial?" })).getByRole("button", { name: "Reset tutorial" }));
      await act(async () => undefined);

      fireEvent.click(screen.getByRole("button", { name: "Restart tour" }));
      act(() => {
        jest.advanceTimersByTime(2000);
      });

      expect(screen.getByRole("group", { name: "Restart interactive tour?" })).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
});
