/** The 404 page: what it says, and the links home and to the job board. */

import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import NotFound from "../not-found";

describe("404 page", () => {
  it("says the page does not exist, with links home and to the job board", () => {
    render(
      <ThemeProvider theme={createAppTheme("dark")}>
        <NotFound />
      </ThemeProvider>
    );

    expect(screen.getByRole("heading", { level: 1, name: /Page not found/ })).toBeInTheDocument();
    expect(screen.getByText("This page does not exist.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Browse jobs" })).toHaveAttribute("href", "/jobs");
  });
});
