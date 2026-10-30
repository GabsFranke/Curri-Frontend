/**
 * Colours for the colour picker: reading a CSS colour, writing it as hex,
 * and moving between RGB and HSV (the picker's area is saturation by value).
 */

import { decomposeColor, hslToRgb } from "@mui/material/styles";

export interface Rgba {
  r: number;
  g: number;
  b: number;
  /** 0 to 1. */
  a: number;
}

export interface Hsv {
  /** 0 to 360. */
  h: number;
  /** 0 to 1. */
  s: number;
  /** 0 to 1. */
  v: number;
}

/** The named colours a template may use, as hex. */
const NAMED: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  purple: "#800080",
  pink: "#ffc0cb",
  brown: "#a52a2a",
  gray: "#808080",
  grey: "#808080",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  lime: "#00ff00",
  maroon: "#800000",
  navy: "#000080",
  olive: "#808000",
  silver: "#c0c0c0",
  teal: "#008080",
  aqua: "#00ffff",
  fuchsia: "#ff00ff",
  transparent: "#00000000",
};

/** A CSS colour (hex, rgb(), hsl() or a named colour) as RGBA, or null when it is none. */
export function parseColor(value: string): Rgba | null {
  const text = value.trim().toLowerCase();
  const color = NAMED[text] ?? text;
  if (!/^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgba?|hsla?)\(.*\))$/.test(color)) return null;
  try {
    const parsed = decomposeColor(color.startsWith("hsl") ? hslToRgb(color) : color);
    const [r, g, b, a = 1] = parsed.values;
    if ([r, g, b, a].some((part) => !Number.isFinite(part))) return null;
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a };
  } catch {
    return null;
  }
}

const pair = (part: number) => Math.round(Math.min(255, Math.max(0, part))).toString(16).padStart(2, "0");

/** "#rrggbb", or "#rrggbbaa" for a colour that is not opaque. */
export function toHex({ r, g, b, a }: Rgba): string {
  return `#${pair(r)}${pair(g)}${pair(b)}${a < 1 ? pair(a * 255) : ""}`;
}

/**
 * A hex colour the user typed ("2c5282", "#abc", "#2c528280"), as "#rrggbb"
 * or, with alpha, "#rrggbbaa"; null when it is not one.
 */
export function normalizeHex(text: string): string | null {
  const digits = text.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3,4}$/.test(digits)) return `#${[...digits].map((digit) => digit + digit).join("")}`;
  if (/^([0-9a-f]{6}|[0-9a-f]{8})$/.test(digits)) return `#${digits}`;
  return null;
}

export function rgbToHsv({ r, g, b }: Rgba): Hsv {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const delta = max - Math.min(red, green, blue);
  let h = 0;
  if (delta > 0) {
    if (max === red) h = ((green - blue) / delta) % 6;
    else if (max === green) h = (blue - red) / delta + 2;
    else h = (red - green) / delta + 4;
  }
  return { h: (h * 60 + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv, a = 1): Rgba {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return { r: f(5), g: f(3), b: f(1), a };
}
