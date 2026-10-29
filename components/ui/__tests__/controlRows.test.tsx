import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import SliderRow from "../SliderRow";
import SwatchPicker from "../SwatchPicker";
import SwitchRow from "../SwitchRow";

const theme = createAppTheme();
const wrap = (node: React.ReactNode) => <ThemeProvider theme={theme}>{node}</ThemeProvider>;

describe("SliderRow", () => {
  it("shows its value with the unit and reports each change", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="Body size" value={11} min={8} max={14} step={0.5} unit="pt" onChange={onChange} />));
    const slider = screen.getByRole("slider", { name: "Body size" });

    expect(screen.getByText("11 pt")).toBeInTheDocument();
    expect(slider).toHaveAttribute("aria-valuetext", "11 pt");

    fireEvent.change(slider, { target: { value: 12.5 } });
    expect(onChange).toHaveBeenLastCalledWith(12.5);
    // The dragged value shows before the change comes back.
    expect(screen.getByText("12.5 pt")).toBeInTheDocument();
  });

  it("shows a value that comes from elsewhere (an undo), with fixed decimals when asked", () => {
    const view = render(wrap(<SliderRow label="Line height" value={1.5} min={1} max={2} step={0.05} decimals={2} onChange={jest.fn()} />));
    expect(screen.getByText("1.50")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("slider", { name: "Line height" }), { target: { value: 1.6 } });
    view.rerender(wrap(<SliderRow label="Line height" value={1.4} min={1} max={2} step={0.05} decimals={2} onChange={jest.fn()} />));

    expect(screen.getByText("1.40")).toBeInTheDocument();
  });

  it("reads Mixed for values that differ until it is moved", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="Page margins" value={15} min={0} max={30} step={1} unit="mm" mixed onChange={onChange} />));
    const slider = screen.getByRole("slider", { name: "Page margins" });

    expect(screen.getByText("Mixed")).toBeInTheDocument();
    expect(slider).toHaveAttribute("aria-valuetext", "Mixed");

    fireEvent.change(slider, { target: { value: 20 } });
    expect(onChange).toHaveBeenLastCalledWith(20);
    expect(slider).toHaveAttribute("aria-valuetext", "20 mm");
  });
});

describe("SwatchPicker", () => {
  const swatches = [
    { value: "#1f3a5f", name: "Navy" },
    { value: "#0f6e6e", name: "Teal" },
  ];

  it("is a radio group with the colour in use checked, whatever its case", () => {
    const onChange = jest.fn();
    render(wrap(<SwatchPicker label="Accent" swatches={swatches} value="#0F6E6E" onChange={onChange} />));

    expect(screen.getByRole("radiogroup", { name: "Accent" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Teal" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Navy" })).toHaveAttribute("aria-checked", "false");

    fireEvent.click(screen.getByRole("radio", { name: "Navy" }));
    expect(onChange).toHaveBeenCalledWith("#1f3a5f");
  });

  it("checks nothing for another colour, and Tab reaches the first swatch", () => {
    render(wrap(<SwatchPicker label="Accent" swatches={swatches} value="#123456" onChange={jest.fn()} />));

    expect(screen.queryByRole("radio", { checked: true })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Navy" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Teal" })).toHaveAttribute("tabindex", "-1");
  });

  it("moves the choice and the focus with the arrow keys, Tab reaching only the chosen swatch", () => {
    const onChange = jest.fn();
    render(wrap(<SwatchPicker label="Accent" swatches={swatches} value="#1f3a5f" onChange={onChange} />));
    const navy = screen.getByRole("radio", { name: "Navy" });
    const teal = screen.getByRole("radio", { name: "Teal" });

    expect(navy).toHaveAttribute("tabindex", "0");
    expect(teal).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(navy, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("#0f6e6e");
    expect(teal).toHaveFocus();

    fireEvent.keyDown(navy, { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith("#0f6e6e");
    fireEvent.keyDown(navy, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});

describe("SwitchRow", () => {
  it("is a labelled switch", () => {
    const onChange = jest.fn();
    render(wrap(<SwitchRow label="Let entries break across pages" checked={false} onChange={onChange} />));
    const control = screen.getByRole("switch", { name: "Let entries break across pages" });

    expect(control).not.toBeChecked();
    fireEvent.click(control);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("can be disabled", () => {
    render(wrap(<SwitchRow label="Locked" checked onChange={jest.fn()} disabled />));

    expect(screen.getByRole("switch", { name: "Locked" })).toBeDisabled();
  });
});
