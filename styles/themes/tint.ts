import { alpha, darken, getContrastRatio, lighten } from "@mui/material/styles";
import type { PaletteMode } from "@mui/material";

/**
 * The tint of a palette colour: `soft` fills selected states, soft buttons,
 * the active nav item and chips; `line` is the border that goes with it.
 * Both are translucent, so they sit on any surface of the theme.
 */
export const getTint = (
  color: { main: string; dark: string },
  mode: PaletteMode
) =>
  mode === "dark"
    ? { soft: alpha(color.main, 0.14), line: alpha(color.main, 0.5) }
    : { soft: alpha(color.main, 0.16), line: alpha(color.dark, 0.55) };

const READABLE = 4.5;

/**
 * The colour as text: links, counts, costs and labels in the accent. Starts
 * from `light` on a dark theme and `dark` on a light one, then lightens or
 * darkens in small steps until it reaches 4.5:1 on both backgrounds.
 */
export const getReadableText = (
  color: { light: string; dark: string },
  background: { default: string; paper: string },
  mode: PaletteMode
) => {
  const start = mode === "dark" ? color.light : color.dark;
  const shift = mode === "dark" ? lighten : darken;
  const reads = (text: string) =>
    getContrastRatio(text, background.default) >= READABLE &&
    getContrastRatio(text, background.paper) >= READABLE;

  for (let step = 0; step <= 50; step += 1) {
    const text = step === 0 ? start : shift(start, step * 0.02);
    if (reads(text)) return text;
  }
  return mode === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)";
};
