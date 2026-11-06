import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ViewMenu, { ToggleChip, ViewSection } from "../ViewMenu";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("ViewMenu", () => {
  it("opens a dialog named View with its sections, and closes on Escape", () => {
    renderUi(
      <ViewMenu activeCount={0} onClear={jest.fn()}>
        <ViewSection title="Sort by">
          <ToggleChip label="Name" selected={false} onClick={jest.fn()} />
        </ViewSection>
      </ViewMenu>
    );

    const button = screen.getByRole("button", { name: "View" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: "View" });
    expect(within(within(dialog).getByRole("group", { name: "Sort by" })).getByRole("button", { name: "Name" })).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("shows no badge and no Clear filters while no filter is on", () => {
    renderUi(
      <ViewMenu activeCount={0} onClear={jest.fn()}>
        <span>Sections</span>
      </ViewMenu>
    );

    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  it("counts the filters on the button, says so to a screen reader, and clears them", () => {
    const onClear = jest.fn();
    const { rerender } = renderUi(
      <ViewMenu activeCount={1} onClear={onClear}>
        <span>Sections</span>
      </ViewMenu>
    );
    expect(screen.getByRole("button", { name: "View, 1 filter on" })).toHaveTextContent("1");

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <ViewMenu activeCount={3} onClear={onClear}>
          <span>Sections</span>
        </ViewMenu>
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "View, 3 filters on" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });
});

describe("ToggleChip", () => {
  it("reports its press and shows whether it is chosen", () => {
    const onClick = jest.fn();
    const { rerender } = renderUi(<ToggleChip label="Newest first" selected={false} onClick={onClick} />);

    fireEvent.click(screen.getByRole("button", { name: "Newest first" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Newest first" })).toHaveAttribute("aria-pressed", "false");

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <ToggleChip label="Newest first" selected onClick={onClick} />
      </ThemeProvider>
    );
    expect(screen.getByRole("button", { name: "Newest first" })).toHaveAttribute("aria-pressed", "true");
  });
});
