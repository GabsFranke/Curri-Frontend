import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import KeyValueList, { type KeyValueListProps } from "../KeyValueList";

const ROWS = [
  { key: "Visa", value: "EU" },
  { key: "Notice period", value: "30 days" },
];

const renderList = (props: Partial<KeyValueListProps> = {}) => {
  const onChange = jest.fn();
  const all: KeyValueListProps = {
    rows: ROWS,
    onChange,
    rowName: "Detail",
    keyPlaceholder: "Detail",
    valuePlaceholder: "Value",
    addLabel: "Add a detail",
    ...props,
  };
  const view = render(
    <ThemeProvider theme={createAppTheme()}>
      <KeyValueList {...all} />
    </ThemeProvider>
  );
  const rerender = (next: Partial<KeyValueListProps>) =>
    view.rerender(
      <ThemeProvider theme={createAppTheme()}>
        <KeyValueList {...all} {...next} />
      </ThemeProvider>
    );
  return { onChange: (props.onChange as jest.Mock | undefined) ?? onChange, rerender };
};

describe("KeyValueList", () => {
  it("edits a value in place, limited to its length", () => {
    const { onChange } = renderList({ valueMaxLength: 200 });

    fireEvent.click(screen.getByRole("button", { name: /^Detail 1 value: EU/ }));
    const input = screen.getByRole("textbox", { name: "Detail 1 value" });
    expect(input).toHaveAttribute("maxLength", "200");
    fireEvent.change(input, { target: { value: "EU citizen" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith([{ key: "Visa", value: "EU citizen" }, ROWS[1]]);
  });

  it("removes a row and moves focus to the row now in its place", () => {
    const { onChange, rerender } = renderList();

    fireEvent.click(screen.getByRole("button", { name: "Remove Visa" }));
    expect(onChange).toHaveBeenCalledWith([ROWS[1]]);
    rerender({ rows: [ROWS[1]] });

    expect(screen.getByRole("button", { name: "Remove Notice period" })).toHaveFocus();
  });

  it("moves focus to the add button when the last row is removed", () => {
    const { rerender } = renderList({ rows: [ROWS[0]] });

    fireEvent.click(screen.getByRole("button", { name: "Remove Visa" }));
    rerender({ rows: [] });

    expect(screen.getByRole("button", { name: "Add a detail" })).toHaveFocus();
  });

  it("opens a rejected new row again with its text", async () => {
    const onChange = jest.fn().mockResolvedValue(false);
    renderList({ onChange });

    fireEvent.click(screen.getByRole("button", { name: "Add a detail" }));
    const key = screen.getByRole("textbox", { name: "New detail name" });
    fireEvent.change(key, { target: { value: "Languages" } });
    fireEvent.keyDown(key, { key: "Enter" });
    const value = screen.getByRole("textbox", { name: "New detail value" });
    fireEvent.change(value, { target: { value: "English" } });
    fireEvent.keyDown(value, { key: "Enter" });
    await act(async () => {});

    expect(onChange).toHaveBeenCalledWith([...ROWS, { key: "Languages", value: "English" }]);
    expect(screen.getByRole("textbox", { name: "New detail value" })).toHaveValue("English");
  });

  it("takes no new row at its limit, or without an add label", () => {
    const { rerender } = renderList({ maxRows: 2 });
    expect(screen.queryByRole("button", { name: "Add a detail" })).not.toBeInTheDocument();

    rerender({ maxRows: undefined, addLabel: undefined });
    expect(screen.queryByRole("button", { name: /Add/ })).not.toBeInTheDocument();
  });

  it("names its controls with their owner when given one", () => {
    renderList({ owner: "Bloom Health", rowName: "Fact", addLabel: "Add a fact" });

    expect(screen.getByRole("button", { name: "Remove Visa in Bloom Health" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a fact in Bloom Health" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Fact 2 value in Bloom Health: 30 days/ })).toBeInTheDocument();
  });
});
