import type { PaletteMode } from "@mui/material";

/**
 * Design tokens beyond the palette, on the MUI theme as `theme.tokens`
 * (typed in `styles/mui.d.ts`). Spacing stays MUI's 8px `theme.spacing`.
 */
export const createTokens = (mode: PaletteMode) => ({
  /** Corner radii in px: sm for chips and inputs, md for buttons and cards, lg for panels, xl for dialogs. */
  radius: { sm: 6, md: 10, lg: 14, xl: 18 },
  /** Elevation: sm for a card at rest, md for menus and popovers, lg for dialogs and floating panels. */
  shadow:
    mode === "dark"
      ? {
          sm: "0 1px 2px rgba(0, 0, 0, 0.3)",
          md: "0 12px 28px -12px rgba(0, 0, 0, 0.5)",
          lg: "0 24px 48px -20px rgba(0, 0, 0, 0.6), 0 10px 20px -12px rgba(0, 0, 0, 0.45)",
        }
      : {
          sm: "0 1px 2px rgba(17, 22, 29, 0.06)",
          md: "0 12px 28px -12px rgba(17, 22, 29, 0.18)",
          lg: "0 24px 48px -24px rgba(17, 22, 29, 0.25), 0 8px 18px -10px rgba(17, 22, 29, 0.16)",
        },
  /** Durations in ms, and the easing for anything that moves. */
  motion: { fast: 150, base: 200, slow: 300, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  /**
   * Font stacks over the CSS variables next/font sets in `app/layout.tsx`:
   * display for h1 to h3, body for everything else, mono for numbers and costs.
   */
  font: {
    display: 'var(--font-bricolage), var(--font-geist-sans), system-ui, sans-serif',
    body: 'var(--font-geist-sans), system-ui, -apple-system, "Segoe UI", sans-serif',
    mono: 'var(--font-geist-mono), ui-monospace, "SFMono-Regular", Consolas, monospace',
  },
});

export type DesignTokens = ReturnType<typeof createTokens>;
