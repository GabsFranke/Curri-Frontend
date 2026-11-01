import React, { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { TemplateStyle } from "@/types/style.types";
import StylePicker, { SUGGESTED_COUNT } from "../StylePicker";

/** 12 styles, handed over out of order: the picker sorts them by sort_order. */
const STYLES = Array.from({ length: 12 }, (_, i) => ({
  id: `style-${i}`,
  name: `Style ${i}`,
  description: `Description of style ${i}`,
  sort_order: i,
})).reverse() as unknown as TemplateStyle[];

function Harness({ disabled = false, onChange }: { disabled?: boolean; onChange?: (ids: string[]) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <ThemeProvider theme={createAppTheme()}>
      <StylePicker
        styles={STYLES}
        selected={selected}
        onChange={(ids) => {
          setSelected(ids);
          onChange?.(ids);
        }}
        disabled={disabled}
      />
    </ThemeProvider>
  );
}

/** The names of the chips in the group under a heading. */
const chipsUnder = (heading: string) =>
  within(screen.getByRole("heading", { name: heading }).parentElement as HTMLElement)
    .getAllByRole("button")
    .map((button) => button.textContent);

describe("StylePicker", () => {
  it("shows the first 8 styles by sort_order under Suggested and the rest under More styles", () => {
    render(<Harness />);

    expect(chipsUnder("Suggested")).toEqual(Array.from({ length: SUGGESTED_COUNT }, (_, i) => `Style ${i}`));
    expect(chipsUnder("More styles")).toEqual(["Style 8", "Style 9", "Style 10", "Style 11"]);
  });

  it("toggles a style on and off and lists the chosen ones as removable chips", () => {
    const onChange = jest.fn();
    render(<Harness onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Style 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Style 9" }));

    expect(onChange).toHaveBeenLastCalledWith(["style-2", "style-9"]);
    expect(screen.getByRole("button", { name: "Style 2" })).toHaveAttribute("aria-pressed", "true");
    const chosen = screen.getByRole("group", { name: "Chosen styles" });
    expect(within(chosen).getByText("Style 2")).toBeInTheDocument();
    expect(within(chosen).getByText("Style 9")).toBeInTheDocument();

    fireEvent.click(within(chosen).getByRole("button", { name: "Remove Style 2" }));
    expect(onChange).toHaveBeenLastCalledWith(["style-9"]);
    expect(screen.getByRole("button", { name: "Style 2" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Style 9" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole("group", { name: "Chosen styles" })).not.toBeInTheDocument();
  });

  it("has no cap on how many styles are chosen", () => {
    const onChange = jest.fn();
    render(<Harness onChange={onChange} />);

    STYLES.forEach((style) => fireEvent.click(screen.getByRole("button", { name: style.name, pressed: false })));

    expect(onChange.mock.lastCall?.[0]).toHaveLength(12);
  });

  it("filters every style by the search, hides Suggested, and says when nothing matches", () => {
    render(<Harness />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search styles" }), { target: { value: "style 1" } });

    expect(screen.queryByRole("heading", { name: "Suggested" })).not.toBeInTheDocument();
    expect(chipsUnder("Results")).toEqual(["Style 1", "Style 10", "Style 11"]);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search styles" }), { target: { value: "zzz" } });
    expect(screen.getByText("No styles match your search.")).toBeInTheDocument();
  });

  it("matches the description too, and Clear search brings back Suggested", () => {
    render(<Harness />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search styles" }), {
      target: { value: "description of style 11" },
    });
    expect(chipsUnder("Results")).toEqual(["Style 11"]);

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("heading", { name: "Suggested" })).toBeInTheDocument();
  });

  it("reads the description of the hovered or focused style in a caption", () => {
    render(<Harness />);
    const style = screen.getByRole("button", { name: "Style 3" });

    fireEvent.mouseEnter(style);
    expect(screen.getByText("Description of style 3")).toBeInTheDocument();
    fireEvent.mouseLeave(style);
    expect(screen.queryByText("Description of style 3")).not.toBeInTheDocument();

    fireEvent.focus(screen.getByRole("button", { name: "Style 10" }));
    expect(screen.getByText("Description of style 10")).toBeInTheDocument();
  });

  it("reserves the height of the longest description with a sizer hidden from the accessibility tree", () => {
    render(<Harness />);

    // Styles 10 and 11 have the longest descriptions (the same length).
    const sizer = screen.getByTestId("style-description-sizer");
    expect(sizer.textContent).toMatch(/^Description of style 1[01]$/);
    expect(sizer).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByText("Description of style 3")).not.toBeInTheDocument();
    expect(screen.getByText("Point at or focus a style to read what it means.")).toBeInTheDocument();
  });

  it("keeps the chips off while disabled", () => {
    render(<Harness disabled />);

    expect(screen.getByRole("button", { name: "Style 0" })).toHaveAttribute("aria-disabled", "true");
  });
});
