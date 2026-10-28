import { alpha } from "@mui/material/styles";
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
