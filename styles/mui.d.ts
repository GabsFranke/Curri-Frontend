// src/types/mui.d.ts or src/theme/custom-types.d.ts
import "@mui/material/styles";
import type React from "react";
import type { DesignTokens } from "./tokens";

declare module "@mui/material/styles" {
  interface TypeBackground {
    alternate: string; // Or the appropriate color type
  }

  // Set on primary and the status colours by `createAppTheme` (styles/themes/tint.ts).
  // Themes have no secondary colour: `palette.secondary` is a copy of primary.
  interface PaletteColor {
    /** Translucent tint for selected states, soft buttons, the active nav item and chips. */
    soft: string;
    /** Border that goes with `soft`. */
    line: string;
    /** The colour as text (links, counts, costs, labels): 4.5:1 on both backgrounds. */
    text: string;
  }

  interface SimplePaletteColorOptions {
    soft?: string;
    line?: string;
    text?: string;
  }

  interface Theme {
    tokens: DesignTokens;
  }

  interface TypographyVariants {
    /** The small mono label above a group of content. */
    eyebrow: React.CSSProperties;
    /** The letter in a company's tile. */
    monogram: React.CSSProperties;
    /** The label under an icon in the nav rail. */
    navLabel: React.CSSProperties;
  }

  interface TypographyVariantsOptions {
    eyebrow?: React.CSSProperties;
    monogram?: React.CSSProperties;
    navLabel?: React.CSSProperties;
  }

  interface ThemeOptions {
    tokens?: DesignTokens;
  }
}

declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    eyebrow: true;
    monogram: true;
    navLabel: true;
  }
}
