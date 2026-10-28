// src/types/mui.d.ts or src/theme/custom-types.d.ts
import "@mui/material/styles";
import type { DesignTokens } from "./tokens";

declare module "@mui/material/styles" {
  interface TypeBackground {
    alternate: string; // Or the appropriate color type
  }

  // Set on primary and the status colours by `createAppTheme` (styles/themes/tint.ts).
  // The app has no `secondary`; MUI's default one is never used.
  interface PaletteColor {
    /** Translucent tint for selected states, soft buttons, the active nav item and chips. */
    soft: string;
    /** Border that goes with `soft`. */
    line: string;
  }

  interface SimplePaletteColorOptions {
    soft?: string;
    line?: string;
  }

  interface Theme {
    tokens: DesignTokens;
  }

  interface ThemeOptions {
    tokens?: DesignTokens;
  }
}
