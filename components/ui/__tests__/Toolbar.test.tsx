import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import Toolbar from "../Toolbar";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

const OPTIONS = ["All", "Draft", "Ready", "Finalized", "Archived"].map((value) => ({ value, label: value }));

describe("Toolbar", () => {
  it("marks only the selected chip as pressed", () => {
    renderUi(<Toolbar filters={{ label: "Status", options: OPTIONS, value: "Draft", onChange: jest.fn() }} />);

    const group = screen.getByRole("group", { name: "Status" });
    const chips = within(group).getAllByRole("button");
    expect(chips).toHaveLength(5);
    expect(chips.map((chip) => chip.getAttribute("aria-pressed"))).toEqual(["false", "true", "false", "false", "false"]);
  });

  it("reports the chip pressed", () => {
    const onChange = jest.fn();
    renderUi(<Toolbar filters={{ label: "Status", options: OPTIONS, value: "All", onChange }} />);

    fireEvent.click(screen.getByRole("button", { name: "Finalized" }));

    expect(onChange).toHaveBeenCalledWith("Finalized");
  });

  it("moves aria-pressed when the value changes", () => {
    const { rerender } = renderUi(<Toolbar filters={{ label: "Status", options: OPTIONS, value: "All", onChange: jest.fn() }} />);

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <Toolbar filters={{ label: "Status", options: OPTIONS, value: "Archived", onChange: jest.fn() }} />
      </ThemeProvider>
    );

    expect(screen.getByRole("button", { name: "Archived" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
  });

  it("reports what is typed in the search", () => {
    const onChange = jest.fn();
    renderUi(<Toolbar search={{ value: "", onChange, label: "Search CVs", placeholder: "Search by name" }} />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search CVs" }), { target: { value: "react" } });

    expect(onChange).toHaveBeenCalledWith("react");
  });
});
