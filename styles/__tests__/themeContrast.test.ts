/**
 * Every theme in the registry keeps its text readable at WCAG AA (4.5:1):
 * button text on every surface a contained button paints (the main colour
 * and its filled shade, the gradient end and hover), both text greys on both
 * backgrounds, each colour's label on its main (`contrastText`), and each
 * colour's text shade (`palette.primary.text` and the status colours') on
 * every surface it sits on: both backgrounds, its soft fill, and a
 * keyboard-focused item in a menu (on a dark theme MUI lightens a menu's
 * Paper by its elevation, and the focused item adds action.focus).
 */

import { decomposeColor, getContrastRatio, getOverlayAlpha, recomposeColor } from "@mui/material/styles";
import { createAppTheme, getFilledShade } from "../theme";
import { themeRegistry } from "../themes/registry";

const AA = 4.5;
// MUI's Menu renders its Paper through Popover, at elevation 8.
const MENU_ELEVATION = 8;
const COLORS = ["primary", "success", "warning", "error", "info"] as const;
const SURFACES = [
  "background.default",
  "background.paper",
  "its soft fill on background.default",
  "its soft fill on background.paper",
  "a focused menu item",
] as const;

/** `top` (translucent) painted over the opaque `base`. */
const over = (base: string, top: string) => {
  const below = decomposeColor(base).values;
  const { values } = decomposeColor(top);
  const opacity = values[3] ?? 1;
  const mix = (channel: number) => Math.round(values[channel] * opacity + below[channel] * (1 - opacity));
  return recomposeColor({ type: "rgb", values: [mix(0), mix(1), mix(2)] });
};

describe.each(themeRegistry.map((theme) => [theme.id, theme.palette] as const))(
  "theme %s",
  (id, palette) => {
    const built = createAppTheme(id).palette;

    it("has button text that reads on the main colour", () => {
      expect(getContrastRatio(palette.primary.contrastText, palette.primary.main)).toBeGreaterThanOrEqual(AA);
    });

    it("has button text that reads on the filled shade (gradient end and hover)", () => {
      const { primary } = built;

      expect(getContrastRatio(primary.contrastText, getFilledShade(primary))).toBeGreaterThanOrEqual(AA);
    });

    it.each([
      ["text.primary", "background.default", palette.text.primary, palette.background.default],
      ["text.primary", "background.paper", palette.text.primary, palette.background.paper],
      ["text.secondary", "background.default", palette.text.secondary, palette.background.default],
      ["text.secondary", "background.paper", palette.text.secondary, palette.background.paper],
    ])("has %s that reads on %s", (_text, _background, text, background) => {
      expect(getContrastRatio(text, background)).toBeGreaterThanOrEqual(AA);
    });

    it.each(COLORS)(
      "has a %s label (contrastText) that reads on main",
      (color) => {
        expect(getContrastRatio(built[color].contrastText, built[color].main)).toBeGreaterThanOrEqual(AA);
      }
    );

    const menuPaper =
      built.mode === "dark"
        ? over(built.background.paper, `rgba(255, 255, 255, ${getOverlayAlpha(MENU_ELEVATION)})`)
        : built.background.paper;
    const surfaces = (soft: string): Record<(typeof SURFACES)[number], string> => ({
      "background.default": built.background.default,
      "background.paper": built.background.paper,
      "its soft fill on background.default": over(built.background.default, soft),
      "its soft fill on background.paper": over(built.background.paper, soft),
      "a focused menu item": over(menuPaper, built.action.focus),
    });

    it.each(COLORS.flatMap((color) => SURFACES.map((surface) => [color, surface] as const)))(
      "has %s.text that reads on %s",
      (color, surface) => {
        const { text, soft } = built[color];

        expect(getContrastRatio(text, surfaces(soft)[surface])).toBeGreaterThanOrEqual(AA);
      }
    );
  }
);
