import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { DynamicStyleControl } from "../dynamic/DynamicStyleControl";
import { getControlType } from "@/utils/styleControlUtils";

const theme = createAppTheme();

/** Renders the control a variable gets, its config from the template's own value. */
function renderControl(path: string, value: string | number | boolean, base: string | number | boolean = value) {
  const onChange = jest.fn();
  const key = path.split(".").at(-1)!;
  render(
    <ThemeProvider theme={theme}>
      <DynamicStyleControl
        label="Body"
        value={value}
        baseValue={base}
        config={getControlType(key, base, path)}
        onChange={onChange}
      />
    </ThemeProvider>
  );
  return onChange;
}

describe("getControlType", () => {
  it.each([
    ["typography.font_size.body", "11pt", "SLIDER_UNIT"],
    ["layout.page.margin_top", "0mm", "SLIDER_UNIT"],
    ["typography.line_height.body", 1.6, "NUMBER"],
    ["typography.line_spacing.paragraph", "1.5", "NUMBER"],
    ["typography.font_weight.headings", 600, "WEIGHT"],
    ["typography.font_weight.bold", "700", "WEIGHT"],
    ["typography.font_weight.body", "bold", "WEIGHT"],
    ["typography.font_family.body", "'Lato', sans-serif", "FONT_SELECT"],
    ["colors.theme.accent", "#2c5282", "COLOR"],
    ["colors.background", "white", "COLOR"],
    ["layout.page.allow_item_breaks", false, "BOOLEAN"],
    ["typography.text_transform.headings", "uppercase", "SELECT"],
    ["typography.headings_align", "center", "SELECT"],
    ["layout.padding.chip", "4px 8px", "MULTI_VALUE"],
    ["layout.flex.align_items", "center", "TEXT"],
    ["layout.transition", "200ms ease", "TEXT"],
  ])("%s = %p is %s", (path, value, type) => {
    expect(getControlType(path.split(".").at(-1)!, value, path).type).toBe(type);
  });

  it("ranges a font size from a sensible least size, a spacing from 0, past the value", () => {
    expect(getControlType("body", "11pt", "typography.font_size.body")).toMatchObject({ unit: "pt", min: 6, max: 48, step: 0.5 });
    expect(getControlType("body", "16px", "typography.font_size.body")).toMatchObject({ unit: "px", min: 8, max: 64, step: 1 });
    expect(getControlType("margin_top", "0mm", "layout.page.margin_top")).toMatchObject({ unit: "mm", min: 0, max: 30 });
    expect(getControlType("max_page_width", "1100px", "layout.sizing.max_page_width")).toMatchObject({ min: 0, max: 3000, step: 10 });
    expect(getControlType("body", 1.6, "typography.line_height.body")).toMatchObject({ unit: "", min: 0.8, max: 3, step: 0.05 });
    expect(getControlType("headings", "0.5px", "typography.letter_spacing.headings")).toMatchObject({ min: -2, max: 6, step: 0.1 });
  });

  it.each([
    ["0.02em", "em", 0.005],
    ["0.1rem", "rem", 0.005],
    ["0.5pt", "pt", 0.1],
    ["0.5px", "px", 0.1],
  ])("starts a letter spacing of %s on a multiple of its step, so the slider can land on 0", (value, unit, step) => {
    const config = getControlType("headings", value, "typography.letter_spacing.headings");
    const steps = config.min! / step;

    expect(config.unit).toBe(unit);
    expect(config.min).toBeLessThan(0);
    expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6);
  });
});

describe("DynamicStyleControl", () => {
  it("gives a length a slider and a number field, writing the value with its unit", () => {
    const onChange = renderControl("typography.font_size.body", "11pt");
    const field = screen.getByRole("spinbutton", { name: "Body" });

    expect(field).toHaveValue("11");
    expect(screen.getByText("pt")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: "Body" }), { target: { value: 12.5 } });
    expect(onChange).toHaveBeenLastCalledWith("12.5pt");

    fireEvent.change(field, { target: { value: "60" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith("60pt");
  });

  it("keeps a plain number a number, and a number written as a string a string", () => {
    const asNumber = renderControl("typography.line_height.body", 1.6);
    fireEvent.change(screen.getByRole("slider", { name: "Body" }), { target: { value: 1.4 } });
    expect(asNumber).toHaveBeenLastCalledWith(1.4);
  });

  it("writes a line height given as a string back as a string", () => {
    const asString = renderControl("typography.line_spacing.paragraph", "1.5");
    fireEvent.change(screen.getByRole("slider", { name: "Body" }), { target: { value: 1.65 } });
    expect(asString).toHaveBeenLastCalledWith("1.65");
  });

  it("gives a colour its picker", () => {
    const onChange = renderControl("colors.text.body", "#333333");

    fireEvent.click(screen.getByRole("button", { name: "Body #333333" }));
    const hex = within(screen.getByRole("dialog", { name: "Body" })).getByRole("textbox", { name: "Hex" });
    fireEvent.change(hex, { target: { value: "445566" } });
    fireEvent.keyDown(hex, { key: "Enter" });

    expect(onChange).toHaveBeenLastCalledWith("#445566");
  });

  it("gives a font family the font picker", () => {
    const onChange = renderControl("typography.font_family.body", "'Lato', sans-serif");

    fireEvent.mouseDown(screen.getByRole("combobox", { name: /^Body/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Inter" }));

    expect(onChange).toHaveBeenLastCalledWith("'Inter', sans-serif");
  });

  it("gives a weight its named weights, keeping a number a number and a string a string", () => {
    const asNumber = renderControl("typography.font_weight.headings", 600);
    const select = screen.getByRole("combobox", { name: /^Body/ });
    expect(select).toHaveTextContent("Semibold");
    fireEvent.mouseDown(select);
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Bold/ }));
    expect(asNumber).toHaveBeenLastCalledWith(700);
  });

  it("writes a weight given as a string back as a string", () => {
    const asString = renderControl("typography.font_weight.bold", "700");
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /^Body/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Medium/ }));
    expect(asString).toHaveBeenLastCalledWith("500");
  });

  it("gives a boolean a switch", () => {
    const onChange = renderControl("layout.page.allow_item_breaks", false);

    fireEvent.click(screen.getByRole("switch", { name: "Body" }));

    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it("gives a keyword its options", () => {
    const onChange = renderControl("typography.text_transform.headings", "uppercase");
    const select = screen.getByRole("combobox", { name: /^Body/ });

    expect(select).toHaveTextContent("Uppercase");
    fireEvent.mouseDown(select);
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Capitalize" }));

    expect(onChange).toHaveBeenLastCalledWith("capitalize");
  });

  it("gives each part of a multi-value its own slider, ranged by the template's value", () => {
    const onChange = renderControl("layout.padding.chip", "6px 8px", "4px 8px");
    const group = screen.getByRole("group", { name: "Body" });

    expect(within(group).getByRole("spinbutton", { name: "Vertical" })).toHaveValue("6");
    fireEvent.change(within(group).getByRole("slider", { name: "Horizontal" }), { target: { value: 12 } });

    expect(onChange).toHaveBeenLastCalledWith("6px 12px");
  });

  it("gives anything else a text field, applied on Enter", () => {
    const onChange = renderControl("layout.transition", "200ms ease");
    const field = screen.getByRole("textbox", { name: "Body" });

    fireEvent.change(field, { target: { value: "150ms linear" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: "Enter" });

    expect(onChange).toHaveBeenLastCalledWith("150ms linear");
  });

  it("never writes an empty text into a numeric variable", () => {
    const onChange = jest.fn();
    render(
      <ThemeProvider theme={theme}>
        <DynamicStyleControl label="Body" value={3} config={{ type: "TEXT" }} onChange={onChange} />
      </ThemeProvider>
    );
    const field = screen.getByRole("textbox", { name: "Body" });

    fireEvent.change(field, { target: { value: "  " } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(field, { target: { value: "4" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  it("falls back to the text field for a value that no longer fits its type", () => {
    renderControl("layout.page.margin_top", "auto", "15mm");

    expect(screen.getByRole("textbox", { name: "Body" })).toHaveValue("auto");
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });
});
