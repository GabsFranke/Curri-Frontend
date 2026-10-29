import {
  alpha,
  darken,
  decomposeColor,
  getContrastRatio,
  getOverlayAlpha,
  lighten,
  recomposeColor,
} from "@mui/material/styles";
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

/**
 * The second shade a filled control paints next to `main` (a contained
 * button's gradient end, its hover): `light` or `dark`, whichever
 * `contrastText` reads better on, so the label never sits on a shade it
 * fails on.
 */
export const getFilledShade = (color: { light: string; dark: string; contrastText: string }) =>
  getContrastRatio(color.contrastText, color.light) >= getContrastRatio(color.contrastText, color.dark)
    ? color.light
    : color.dark;

const READABLE = 4.5;
const WHITE = "rgb(255, 255, 255)";
const BLACK = "rgb(0, 0, 0)";

/** A translucent colour painted over an opaque one, as the opaque colour you see. */
const paintOver = (base: string, top: string) => {
  const below = decomposeColor(base).values;
  const { values } = decomposeColor(top);
  const opacity = values[3] ?? 1;
  const mix = (channel: number) => Math.round(values[channel] * opacity + below[channel] * (1 - opacity));
  return recomposeColor({ type: "rgb", values: [mix(0), mix(1), mix(2)] });
};

// MUI's palette.action.focus, which a keyboard-focused MenuItem paints.
const FOCUS = { dark: "rgba(255, 255, 255, 0.12)", light: "rgba(0, 0, 0, 0.12)" };
// A Menu's Paper sits at elevation 8; on a dark theme MUI lightens Paper by elevation with a white overlay.
const MENU_ELEVATION = 8;

/**
 * The colour as text: links, counts, costs and labels in the accent. Starts
 * from `light` on a dark theme and `dark` on a light one, then lightens or
 * darkens in small steps until it reaches 4.5:1 on every surface it sits on:
 * both backgrounds, the colour's own soft fill on either, and a focused item
 * in a menu (paper plus the elevation overlay plus action.focus, the lightest
 * surface on a dark theme and the darkest on a light one).
 */
export const getReadableText = (
  color: { main: string; light: string; dark: string },
  background: { default: string; paper: string },
  mode: PaletteMode
) => {
  const { soft } = getTint(color, mode);
  const menu =
    mode === "dark" ? paintOver(background.paper, alpha("#fff", getOverlayAlpha(MENU_ELEVATION))) : background.paper;
  const surfaces = [
    background.default,
    background.paper,
    paintOver(background.default, soft),
    paintOver(background.paper, soft),
    paintOver(menu, FOCUS[mode]),
  ];
  const start = mode === "dark" ? color.light : color.dark;
  const shift = mode === "dark" ? lighten : darken;
  const reads = (text: string) => surfaces.every((surface) => getContrastRatio(text, surface) >= READABLE);

  for (let step = 0; step <= 50; step += 1) {
    const text = step === 0 ? start : shift(start, step * 0.02);
    if (reads(text)) return text;
  }
  return mode === "dark" ? WHITE : BLACK;
};

/**
 * The label on `main` (filled buttons, chips, badges): the theme's
 * `contrastText` when it reaches 4.5:1 there, otherwise white or black,
 * whichever reads better (one of the two always reaches 4.5:1).
 */
export const getReadableContrastText = (color: { main: string; contrastText: string }) => {
  if (getContrastRatio(color.contrastText, color.main) >= READABLE) return color.contrastText;
  return getContrastRatio(WHITE, color.main) >= getContrastRatio(BLACK, color.main) ? WHITE : BLACK;
};
