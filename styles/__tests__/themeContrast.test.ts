/**
 * Every theme in the registry keeps its text readable: button text on every
 * surface a contained button paints (the main colour and its filled shade,
 * the gradient end and hover), both text greys on both backgrounds, and each colour's text
 * shade (`palette.primary.text` and the status colours') on both
 * backgrounds, at WCAG AA (4.5:1).
 */

import { getContrastRatio } from "@mui/material/styles";
import { createAppTheme, getFilledShade } from "../theme";
import { themeRegistry } from "../themes/registry";

const AA = 4.5;

describe.each(themeRegistry.map((theme) => [theme.id, theme.palette] as const))(
  "theme %s",
  (id, palette) => {
    it("has button text that reads on the main colour", () => {
      expect(getContrastRatio(palette.primary.contrastText, palette.primary.main)).toBeGreaterThanOrEqual(AA);
    });

    it("has button text that reads on the filled shade (gradient end and hover)", () => {
      const { primary } = createAppTheme(id).palette;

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

    it.each(["primary", "success", "warning", "error", "info"] as const)(
      "has %s.text that reads on both backgrounds",
      (color) => {
        const { text } = createAppTheme(id).palette[color];

        expect(getContrastRatio(text, palette.background.default)).toBeGreaterThanOrEqual(AA);
        expect(getContrastRatio(text, palette.background.paper)).toBeGreaterThanOrEqual(AA);
      }
    );
  }
);
