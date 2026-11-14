import React from "react";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useUiStore } from "@/store/uiStore";
import GlobalSnackbar from "../GlobalSnackbar";
import { TOAST_DURATION_MS, TOAST_PROBLEM_DURATION_MS } from "../Toast";

describe("GlobalSnackbar", () => {
  let hasFocus: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    hasFocus = jest.spyOn(document, "hasFocus").mockReturnValue(true);
  });
  afterEach(() => {
    hasFocus.mockRestore();
    jest.useRealTimers();
  });

  const show = (message: string, severity: "success" | "error") => {
    render(
      <ThemeProvider theme={createAppTheme()}>
        <GlobalSnackbar />
      </ThemeProvider>
    );
    act(() => useUiStore.getState().showSnackbar(message, severity));
  };

  it("keeps an error for the problem time, not the success time", () => {
    show("Could not save the application", "error");

    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS + 1000));
    expect(screen.getByText("Could not save the application")).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(TOAST_PROBLEM_DURATION_MS - TOAST_DURATION_MS));
    expect(screen.queryByText("Could not save the application")).not.toBeInTheDocument();
  });

  it("closes a success after the success time", () => {
    show("Saved", "success");

    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });
});
