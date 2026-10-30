import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import SelectRow from "../SelectRow";
import SliderRow from "../SliderRow";
import SwatchPicker from "../SwatchPicker";
import SwitchRow from "../SwitchRow";

const theme = createAppTheme();
const wrap = (node: React.ReactNode) => <ThemeProvider theme={theme}>{node}</ThemeProvider>;

describe("SliderRow", () => {
  const field = (name: string) => screen.getByRole("spinbutton", { name });

  it("shows its value in a field with the unit and reports each slider change", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="Body size" value={11} min={8} max={14} step={0.5} unit="pt" onChange={onChange} />));
    const slider = screen.getByRole("slider", { name: "Body size" });

    expect(field("Body size")).toHaveValue("11");
    expect(screen.getByText("pt")).toBeInTheDocument();
    expect(slider).toHaveAttribute("aria-valuetext", "11 pt");

    fireEvent.change(slider, { target: { value: 12.5 } });
    expect(onChange).toHaveBeenLastCalledWith(12.5);
    // The dragged value shows before the change comes back.
    expect(field("Body size")).toHaveValue("12.5");
  });

  it("applies a typed value on Enter or blur, past the slider's ends too, and Escape puts it back", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="Body size" value={11} min={8} max={14} step={0.5} unit="pt" onChange={onChange} />));
    const input = field("Body size");

    fireEvent.change(input, { target: { value: "13" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(13);

    fireEvent.change(input, { target: { value: "20" } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(20);

    fireEvent.change(input, { target: { value: "9" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("20");
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("ignores text that is not a number, and a blur with no change", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="Body size" value={11} min={8} max={14} step={0.5} unit="pt" onChange={onChange} />));
    const input = field("Body size");

    fireEvent.focus(input);
    fireEvent.blur(input);
    fireEvent.change(input, { target: { value: "big" } });
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue("11");
  });

  it("refuses a negative value on a slider that starts at 0, and allows one on a slider that starts below", () => {
    const onChange = jest.fn();
    const { rerender } = render(wrap(<SliderRow label="Margin" value={2} min={0} max={30} step={1} unit="mm" onChange={onChange} />));
    const input = field("Margin");

    fireEvent.change(input, { target: { value: "-5" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue("2");

    rerender(wrap(<SliderRow label="Margin" value={2} min={-10} max={30} step={1} unit="mm" onChange={onChange} />));
    fireEvent.change(field("Margin"), { target: { value: "-5" } });
    fireEvent.keyDown(field("Margin"), { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(-5);
  });

  it("steps with the arrow keys, ten steps with Shift", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="Body size" value={11} min={8} max={14} step={0.5} unit="pt" onChange={onChange} />));

    fireEvent.keyDown(field("Body size"), { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith(11.5);
    fireEvent.keyDown(field("Body size"), { key: "ArrowDown", shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith(6.5);
  });

  it("shows a value that comes from elsewhere (an undo), with fixed decimals when asked", () => {
    const view = render(wrap(<SliderRow label="Line height" value={1.5} min={1} max={2} step={0.05} decimals={2} onChange={jest.fn()} />));
    expect(field("Line height")).toHaveValue("1.50");

    fireEvent.change(screen.getByRole("slider", { name: "Line height" }), { target: { value: 1.6 } });
    view.rerender(wrap(<SliderRow label="Line height" value={1.4} min={1} max={2} step={0.05} decimals={2} onChange={jest.fn()} />));

    expect(field("Line height")).toHaveValue("1.40");
  });

  it("reads Mixed for values that differ until it is set", () => {
    const onChange = jest.fn();
    render(wrap(<SliderRow label="All margins" value={15} min={0} max={30} step={1} unit="mm" mixed onChange={onChange} />));
    const slider = screen.getByRole("slider", { name: "All margins" });

    expect(field("All margins")).toHaveValue("");
    expect(field("All margins")).toHaveAttribute("placeholder", "Mixed");
    expect(slider).toHaveAttribute("aria-valuetext", "Mixed");

    fireEvent.change(slider, { target: { value: 20 } });
    expect(onChange).toHaveBeenLastCalledWith(20);
    expect(slider).toHaveAttribute("aria-valuetext", "20 mm");
  });
});

describe("SelectRow", () => {
  const options = [
    { value: "400", label: "Regular", hint: "400", fontWeight: 400 },
    { value: "700", label: "Bold", hint: "700", fontWeight: 700 },
  ];

  it("shows the chosen option and reports another", () => {
    const onChange = jest.fn();
    render(wrap(<SelectRow label="Headings" options={options} value="700" onChange={onChange} />));
    const select = screen.getByRole("combobox", { name: /^Headings/ });

    expect(select).toHaveTextContent("Bold");
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: /Regular/ })).toHaveTextContent("400");
    fireEvent.click(within(listbox).getByRole("option", { name: /Regular/ }));

    expect(onChange).toHaveBeenCalledWith("400");
  });

  it("puts options under their group headings, and reads Choose for a value it does not offer", () => {
    render(
      wrap(
        <SelectRow
          label="Body"
          value="nothing"
          onChange={jest.fn()}
          options={[
            { value: "a", label: "Inter", group: "Web fonts" },
            { value: "b", label: "Arial", group: "System fonts" },
          ]}
        />
      )
    );
    const select = screen.getByRole("combobox", { name: /^Body/ });

    expect(select).toHaveTextContent("Choose");
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByText("Web fonts")).toBeInTheDocument();
    expect(within(listbox).getByText("System fonts")).toBeInTheDocument();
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
