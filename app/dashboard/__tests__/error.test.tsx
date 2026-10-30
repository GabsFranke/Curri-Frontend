import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DashboardError from "../error";

const renderError = (reset = jest.fn()) => {
  render(
    <ThemeProvider theme={createAppTheme()}>
      <DashboardError error={new Error("Profile not found")} reset={reset} />
    </ThemeProvider>
  );
  return reset;
};

describe("DashboardError", () => {
  it("says what failed, with Try again, Log out and Go home", () => {
    renderError();

    expect(screen.getByRole("heading", { name: "Unable to load the dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Profile not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log out" })).toHaveAttribute("href", "/auth/logout");
    expect(screen.getByRole("link", { name: "Go home" })).toHaveAttribute("href", "/");
  });

  it("tries again with Next's reset", () => {
    const reset = renderError();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
