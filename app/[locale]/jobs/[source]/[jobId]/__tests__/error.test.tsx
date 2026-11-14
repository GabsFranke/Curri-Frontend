import React from "react";
import { fireEvent, render as rtlRender, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { logError } from "@/lib/logger";
import JobDetailError from "../error";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => ({ refresh: mockRefresh }),
}));
jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const theme = createAppTheme("dark");
const render = (ui: React.ReactElement) => rtlRender(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe("job detail error page", () => {
  it("says the job could not be loaded, logs the error, and links back to the board", () => {
    const error = new Error("Public jobs request failed with 503: /jsearch/abc");
    const { container } = render(<JobDetailError error={error} reset={jest.fn()} />);

    expect(screen.getByRole("heading", { name: "This job could not be loaded" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute("href", "/jobs");
    expect(logError).toHaveBeenCalledWith("Job detail page failed", error);
    // The raw message (the backend's path, its status) is for the log only.
    expect(container).not.toHaveTextContent(/request failed|jsearch|503/);
  });

  it("reads the job again on Try again: the server page is refreshed and the boundary reset", () => {
    const reset = jest.fn();
    render(<JobDetailError error={new Error("503")} reset={reset} />);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
