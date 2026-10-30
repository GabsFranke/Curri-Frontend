import type { PaletteMode } from "@mui/material";

/**
 * Design tokens beyond the palette, on the MUI theme as `theme.tokens`
 * (typed in `styles/mui.d.ts`). Spacing stays MUI's 8px `theme.spacing`.
 */
export const createTokens = (mode: PaletteMode) => ({
  /** Corner radii in px: sm for chips and inputs, md for buttons and cards, lg for panels, xl for dialogs, pill for fully round tags. */
  radius: { sm: 6, md: 10, lg: 14, xl: 18, pill: 999 },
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
  /** Public site type sizes: the h1 hero title, each section's h2, and the lede under a title. */
  publicType: {
    hero: "clamp(2.5rem, 1.5rem + 3.7vw, 4.3rem)",
    section: "clamp(1.9rem, 1.35rem + 1.9vw, 2.85rem)",
    lede: "1.18rem",
  },
  /**
   * CV paper colours, the same in every theme: the page, its ink, muted text,
   * hairlines, accent and highlighter mark; the coverage badge (ok); the
   * home sample's editable lines (`tipBg` focused, `rule` hovered). The editing overlays on the
   * paper: the hover ring, the edited line's fill, Curri's tracked changes
   * (inserted and deleted text, the Accept and Undo buttons' outline), the
   * skeleton of a section Curri has not written yet and the rule joining
   * pages when page breaks are hidden.
   */
  paper: {
    bg: "#fbfaf8",
    ink: "#1c222b",
    muted: "#5d6775",
    line: "#e4e1da",
    accent: "#9a5600",
    mark: "#fde3a7",
    okBg: "#e3f2e6",
    okInk: "#1a6b30",
    tipBg: "#fff4dc",
    rule: "#c9c3b6",
    hover: "#efe7d6",
    editBg: "#fff8e8",
    insBg: "#fff1cc",
    insLine: "#d9a440",
    delInk: "#b42318",
    delBg: "rgba(180, 35, 24, 0.08)",
    reviewLine: "#d8d3c8",
    skeleton: "rgba(28, 34, 43, 0.1)",
    pageRule: "#d5d0c4",
  },
});

export type DesignTokens = ReturnType<typeof createTokens>;
