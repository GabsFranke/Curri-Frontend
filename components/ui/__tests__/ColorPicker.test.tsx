import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ColorPicker from "../ColorPicker";
import { hsvToRgb, normalizeHex, parseColor, rgbToHsv, toHex } from "@/utils/color";

const theme = createAppTheme();
const presets = [
  { label: "Accents", swatches: [{ value: "#1f3a5f", name: "Navy" }, { value: "#0f6e6e", name: "Teal" }] },
  { label: "This template", swatches: [{ value: "#2c5282", name: "Theme accent" }] },
];

function renderPicker(value = "#2c5282") {
  const onChange = jest.fn();
  const view = render(
    <ThemeProvider theme={theme}>
      <ColorPicker label="Accent" value={value} onChange={onChange} presets={presets} />
    </ThemeProvider>
  );
  const rerender = (next: string) =>
    view.rerender(
      <ThemeProvider theme={theme}>
        <ColorPicker label="Accent" value={next} onChange={onChange} presets={presets} />
      </ThemeProvider>
    );
  return { onChange, rerender };
}

const openPicker = () => {
  fireEvent.click(screen.getByRole("button", { name: /^Accent/ }));
  return screen.getByRole("dialog", { name: "Accent" });
};

describe("ColorPicker", () => {
  it("shows the colour's hex on its swatch button, closed until clicked", () => {
    renderPicker("#2C5282");
    const trigger = screen.getByRole("button", { name: "Accent #2c5282" });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    openPicker();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("applies a typed hex on Enter, three digits too, and keeps the field focused on open", () => {
    const { onChange } = renderPicker();
    const dialog = openPicker();
    const hex = within(dialog).getByRole("textbox", { name: "Hex" });

    expect(hex).toHaveFocus();
    expect(hex).toHaveValue("2C5282");
    fireEvent.change(hex, { target: { value: "#123456" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(hex, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith("#123456");

    fireEvent.change(hex, { target: { value: "abc" } });
    fireEvent.blur(hex);
    expect(onChange).toHaveBeenLastCalledWith("#aabbcc");
  });

  it("says when a typed hex is not one, and puts the colour back on blur", () => {
    const { onChange } = renderPicker();
    const dialog = openPicker();
    const hex = within(dialog).getByRole("textbox", { name: "Hex" });

    fireEvent.change(hex, { target: { value: "12zz" } });
    fireEvent.keyDown(hex, { key: "Enter" });
    expect(hex).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Type six hex digits");

    fireEvent.blur(hex);
    expect(hex).toHaveValue("2C5282");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("picks a preset from the accents and from the template's own colours", () => {
    const { onChange } = renderPicker();
    const dialog = openPicker();

    expect(within(dialog).getByRole("radiogroup", { name: "Accents" })).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Theme accent" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Teal" }));

    expect(onChange).toHaveBeenLastCalledWith("#0f6e6e");
  });

  it("moves saturation and brightness with the arrow keys, ten times as far with Shift", () => {
    const { onChange } = renderPicker("#808080");
    const area = within(openPicker()).getByRole("slider", { name: "Saturation and brightness" });

    expect(area).toHaveAttribute("aria-valuetext", "Saturation 0%, brightness 50%");
    fireEvent.keyDown(area, { key: "ArrowUp", shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith(toHex(hsvToRgb({ h: 0, s: 0, v: 128 / 255 + 0.1 })));
    fireEvent.keyDown(area, { key: "ArrowRight" });
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 1%, brightness 60%");
  });

  it("changes the hue with its slider", () => {
    const { onChange } = renderPicker("#ff0000");
    const hue = within(openPicker()).getByRole("slider", { name: "Hue" });

    fireEvent.change(hue, { target: { value: 120 } });

    expect(onChange).toHaveBeenLastCalledWith("#00ff00");
  });

  it("follows a value that changed elsewhere (an undo), keeping a grey's hue", () => {
    const { rerender } = renderPicker("#ff0000");
    const dialog = openPicker();
    fireEvent.change(within(dialog).getByRole("slider", { name: "Hue" }), { target: { value: 200 } });

    rerender("#1f3a5f");
    expect(within(dialog).getByRole("textbox", { name: "Hex" })).toHaveValue("1F3A5F");
    rerender("#000000");
    expect(within(dialog).getByRole("slider", { name: "Hue" })).toHaveValue(String(Math.round(rgbToHsv(parseColor("#1f3a5f")!).h)));
  });

  it("writes nothing when opened and closed", () => {
    const { onChange } = renderPicker();
    const dialog = openPicker();

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("color utils", () => {
  it("reads hex, rgb, hsl and named colours", () => {
    expect(parseColor("#abc")).toEqual({ r: 170, g: 187, b: 204, a: 1 });
    expect(parseColor("rgb(44, 82, 130)")).toEqual({ r: 44, g: 82, b: 130, a: 1 });
    expect(toHex(parseColor("hsl(0, 100%, 50%)")!)).toBe("#ff0000");
    expect(toHex(parseColor("navy")!)).toBe("#000080");
    expect(toHex(parseColor("rgba(0, 0, 0, 0.5)")!)).toBe("#00000080");
    expect(parseColor("bold")).toBeNull();
  });

  it("normalizes typed hex and goes round HSV", () => {
    expect(normalizeHex("ABC")).toBe("#aabbcc");
    expect(normalizeHex("#2C5282")).toBe("#2c5282");
    expect(normalizeHex("12345")).toBeNull();
    const color = parseColor("#2c5282")!;
    expect(toHex(hsvToRgb(rgbToHsv(color)))).toBe("#2c5282");
  });
});
