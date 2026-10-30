import React from "react";
import { fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import EmptyState from "../EmptyState";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

describe("EmptyState", () => {
  it("renders the title, message and a CTA that calls onClick", () => {
    const onClick = jest.fn();
    render(
      <EmptyState
        title="No jobs found"
        message="Try a broader search."
        action={{ label: "Edit queries", onClick }}
      />
    );

    const status = screen.getByRole("status");
    expect(within(status).getByRole("heading", { name: "No jobs found" })).toBeInTheDocument();
    expect(screen.getByText("Try a broader search.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit queries" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders the CTA as a link when href is set", () => {
    render(<EmptyState title="Nothing here" action={{ label: "Browse jobs", href: "/jobs" }} />);
    expect(screen.getByRole("link", { name: "Browse jobs" })).toHaveAttribute("href", "/jobs");
  });

  it("omits the CTA when no action is given", () => {
    render(<EmptyState title="Nothing here" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
