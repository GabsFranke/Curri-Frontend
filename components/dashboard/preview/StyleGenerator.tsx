import { AVAILABLE_FONTS, FontDefinition } from "@/config/fonts";
import { StyleVariables } from "@/types/style.types";
import type { DesignTokens } from "@/styles/tokens";

/** The width of the frame's scrollbar (`generateScrollbarCSS`); `PagePlaceholder` measures its gutter with the same rule. */
export const FRAME_SCROLLBAR_PX = 10;

/** The gap between two sheets while page breaks show, in CSS px of the page. */
export const PAGE_GAP_PX = 60;

/**
 * The CV page's own motions in ms, beside the theme's motion tokens: what Curri just wrote
 * fading in (`reveal`), each line `stagger` after the one before; a new line's keyword
 * sweeping in once it settles (`sweep`); one pulse of the skeleton that stands for a section
 * Curri has not written yet (`pulse`, a loop). They reach the page as CSS variables
 * (`--curri-reveal`, `--curri-stagger`, `--curri-sweep`, `--curri-pulse`), which
 * `public/iframe-controller.js` reads to time the same motions.
 */
export const PAGE_MOTION = { reveal: 500, stagger: 45, sweep: 600, pulse: 1400 } as const;

/** What the page's sheets and overlays take from the app's theme. */
export interface PageTheme {
  paper: DesignTokens["paper"];
  motion: DesignTokens["motion"];
  /** The canvas around the sheets (`background.default`) and the muted text on it (the page labels). */
  canvas: string;
  canvasMuted: string;
  /** The edited line's ring and focus outlines (`primary.main`). */
  accent: string;
  /** The sheets' shadow. */
  shadow: string;
  /** The scrollbar thumb at rest (`text.disabled`) and under the pointer (`text.secondary`). */
  scrollbarThumb: string;
  scrollbarThumbHover: string;
}

/** A page setting that may be stored as a boolean or as text ("false" is off, not on). */
function pageFlag(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "string") return value.trim().toLowerCase() === "true";
  return Boolean(value);
}

/**
 * Utility class for generating CSS from style variables and preview modes
 */
export class StyleGenerator {
  /**
   * Generate CSS variables from dynamic style configuration
   */
  static generateCSS(styleVars: StyleVariables): string {
    if (!styleVars || typeof styleVars !== "object") {
      console.warn(
        "Style variables are not a valid object. Returning empty CSS."
      );
      return "";
    }

    let css = "/* Generated CSS */\n:root {\n";
    const variables = this.flattenStyleVariables(styleVars);

    for (const [key, value] of Object.entries(variables)) {
      const cssValue = this.toCssValue(value);
      if (cssValue) {
        css += `  --${key}: ${cssValue};\n`;
      }
    }

    css += "}\n";
    return css;
  }

  /**
   * Generates Google Fonts @import URL based on the fonts used in style variables.
   */
  static generateFontImports(
    styleVars: StyleVariables,
    availableFonts: FontDefinition[] = AVAILABLE_FONTS
  ): string {
    if (!styleVars || typeof styleVars !== "object") {
      return "";
    }

    const flattenedStyles = this.flattenStyleVariables(styleVars);

    const usedFontValues = new Set<string>();

    // Find all font-family values in the styles
    // The flattened keys use kebab-case format like "typography-font-family-body"
    for (const [key, value] of Object.entries(flattenedStyles)) {
      if (key.includes("font-family") && typeof value === "string") {
        usedFontValues.add(value);
      }
    }

    if (usedFontValues.size === 0) {
      return "";
    }

    const fontsToImport: { family: string; weights: Set<string | number> }[] =
      [];

    // Match used fonts with the available Google Fonts
    for (const fontValue of usedFontValues) {
      const matchingFont = availableFonts.find(
        (font) => font.value === fontValue && font.provider === "google"
      );

      if (matchingFont) {
        const family = matchingFont.label.replace(/\s/g, "+");
        let existingEntry = fontsToImport.find((f) => f.family === family);

        if (!existingEntry) {
          existingEntry = { family, weights: new Set() };
          fontsToImport.push(existingEntry);
        }

        // For simplicity, we'll import all available weights for the selected font.
        // A more advanced implementation could scan for `font-weight` variables.
        matchingFont.weights.forEach((weight) =>
          existingEntry.weights.add(weight)
        );
      } else {
      }
    }

    if (fontsToImport.length === 0) {
      return "";
    }

    // Construct the Google Fonts URL
    const families = fontsToImport
      .map((font) => {
        const weights = Array.from(font.weights).sort().join(",");
        return `family=${font.family}${weights ? `:wght@${weights}` : ""}`;
      })
      .join("&");

    const importUrl = `@import url('https://fonts.googleapis.com/css2?${families}&display=swap');`;

    return importUrl;
  }

  /**
   * Recursively flattens nested style variables into kebab-case CSS variable names.
   * Matches the backend implementation exactly.
   */
  private static flattenStyleVariables(
    obj: StyleVariables | Record<string, string | number | object>,
    prefix = ""
  ): Record<string, string | number> {
    const result: Record<string, string | number> = {};

    for (const [key, value] of Object.entries(obj)) {
      const kebabKey = this.toKebabCase(key);
      const fullKey = prefix ? `${prefix}-${kebabKey}` : kebabKey;

      if (value && typeof value === "object" && !Array.isArray(value)) {
        // Recursively flatten nested objects
        Object.assign(
          result,
          this.flattenStyleVariables(
            value as Record<string, string | number | object>,
            fullKey
          )
        );
      } else {
        // Store primitive values
        result[fullKey] = value as string | number;
      }
    }

    return result;
  }

  /**
   * Converts a string to kebab-case, handling both camelCase and snake_case.
   */
  private static toKebabCase(str: string): string {
    return str
      .replace(/_/g, "-") // Convert underscores to hyphens first
      .replace(/([A-Z])/g, "-$1") // Convert camelCase
      .toLowerCase()
      .replace(/^-/, "") // Remove leading hyphen
      .replace(/-+/g, "-"); // Replace multiple consecutive hyphens with single hyphen
  }

  /**
   * Helper to ensure values are strings and handle null/undefined.
   */
  private static toCssValue(value: string | number): string {
    if (value === null || value === undefined) return "";
    return String(value);
  }

  /**
   * The A4 page as the PDF prints it: 210mm wide with the template's page
   * margins (on `.cv-container`, as `--curri-page-mt`/`--curri-page-mb` for
   * the controller's pagination) and the PDF's break rules. The controller
   * (`public/iframe-controller.js`) flows the content over A4 sheets.
   */
  static generateA4ConstraintCSS(styleVars?: StyleVariables): string {
    // Extract page settings from style variables
    const layout = styleVars?.layout as Record<string, unknown> | undefined;
    const page = (layout?.page as Record<string, unknown>) || {};

    // Extract page margins with fallback defaults
    const pageMargins = {
      top: (page.marginTop as string) || (page.margin_top as string) || '15mm',
      bottom: (page.marginBottom as string) || (page.margin_bottom as string) || '15mm',
      left: (page.marginLeft as string) || (page.margin_left as string) || '15mm',
      right: (page.marginRight as string) || (page.margin_right as string) || '15mm',
    };

    // Extract page break behavior settings with defaults
    const allowSectionBreaks = pageFlag(page.allow_section_breaks ?? page.allowSectionBreaks, true);
    const allowItemBreaks = pageFlag(page.allow_item_breaks ?? page.allowItemBreaks, false);

    // Build page break rules based on settings
    const sectionBreakRule = allowSectionBreaks ? 'auto' : 'avoid';
    const itemBreakRule = allowItemBreaks ? 'auto' : 'avoid';

    return `
      /* A4 Constraint CSS */
      :root {
        --curri-page-mt: var(--layout-page-margin-top, ${pageMargins.top});
        --curri-page-mb: var(--layout-page-margin-bottom, ${pageMargins.bottom});
      }

      /* A steady width for the fit-to-width zoom, with or without a scrollbar */
      html {
        scrollbar-gutter: stable;
      }

      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        /* Ensure consistent font rendering */
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        text-rendering: optimizeLegibility;
      }

      /* The pages: one flow of content; the controller draws the sheets and the gaps between them */
      .a4-page {
        position: relative;
        width: 210mm;
        min-height: 297mm;
        margin: 0 auto;
        background: var(--curri-paper, #ffffff);
      }

      .a4-content {
        width: 100%;
        box-sizing: border-box;
        overflow-wrap: break-word;
        word-wrap: break-word;
      }

      /* Apply page margins to the actual CV container */
      /* This is the single source of truth for page margins in the preview */
      .cv-container {
        padding: var(--curri-page-mt) var(--layout-page-margin-right, ${pageMargins.right}) var(--curri-page-mb) var(--layout-page-margin-left, ${pageMargins.left}) !important;
        box-sizing: border-box;
      }

      /* Page break handling for sections - user configurable */
      .cv-section, section {
        page-break-inside: ${sectionBreakRule};
        break-inside: ${sectionBreakRule};
      }

      /* Page break handling for individual items - user configurable */
      .experience-item, .education-item, .project-item,
      .certification-item, .award-item, .publication-item,
      .volunteer-item, .skill-category, .language-item {
        page-break-inside: ${itemBreakRule};
        break-inside: ${itemBreakRule};
      }

      /* Prevent headings from being orphaned at bottom of page */
      h1, h2, h3, h4, h5, h6 {
        page-break-after: avoid;
        break-after: avoid;
      }

      /* Print optimizations */
      @media print {
        /* Critical: @page rules don't support CSS custom properties, so we use computed values */
        @page {
          size: A4;
          margin-top: ${pageMargins.top};
          margin-bottom: ${pageMargins.bottom};
          margin-left: ${pageMargins.left};
          margin-right: ${pageMargins.right};
        }

        body {
          padding: 0;
          background: white;
        }

        .curri-page-gap, .curri-sheet, .curri-page-band, .curri-page-label, .curri-page-rule {
          display: none !important;
        }
      }
    `;
  }

  /**
   * Generate mode-specific CSS styles
   */
  static generateModeCSS(): string {
    // Preview mode has been removed, returning default web styles (empty string)
    return "";
  }

  /**
   * The sheets around the content and the paper's colours. With page breaks
   * shown, the sheets stand apart (a gap, a soft shadow, a mono "Page N"
   * above each); hidden, they join with a dashed rule. The gap is read by the
   * controller (`--curri-page-gap`), which places the sheets.
   */
  static generatePageBreakCSS(showPageBreaks: boolean, theme: PageTheme): string {
    const { paper } = theme;
    return `
      @import url('https://fonts.googleapis.com/css2?family=Geist:wght@500;600&family=Geist+Mono:wght@500&display=swap');

      :root {
        --curri-page-gap: ${showPageBreaks ? PAGE_GAP_PX : 0}px;
        --curri-canvas: ${theme.canvas};
        --curri-canvas-muted: ${theme.canvasMuted};
        --curri-accent: ${theme.accent};
        --curri-paper: ${paper.bg};
        --curri-ink: ${paper.ink};
        --curri-muted: ${paper.muted};
        --curri-mark: ${paper.mark};
        --curri-hover: ${paper.hover};
        --curri-edit-bg: ${paper.editBg};
        --curri-ins-bg: ${paper.insBg};
        --curri-ins-line: ${paper.insLine};
        --curri-del-ink: ${paper.delInk};
        --curri-del-bg: ${paper.delBg};
        --curri-review-line: ${paper.reviewLine};
        --curri-skeleton: ${paper.skeleton};
        --curri-fast: ${theme.motion.fast}ms;
        --curri-base: ${theme.motion.base}ms;
        --curri-slow: ${theme.motion.slow}ms;
        --curri-ease: ${theme.motion.easing};
        --curri-reveal: ${PAGE_MOTION.reveal}ms;
        --curri-stagger: ${PAGE_MOTION.stagger}ms;
        --curri-sweep: ${PAGE_MOTION.sweep}ms;
        --curri-pulse: ${PAGE_MOTION.pulse}ms;
        --curri-ui-font: "Geist", system-ui, -apple-system, "Segoe UI", sans-serif;
      }

      /* The canvas around the sheets, over any page background a template sets on body */
      @media screen {
        body {
          margin: 0 !important;
          /* Room above the first sheet for its "Page 1" label, whatever the zoom */
          padding: calc(26px / var(--curri-zoom, 1)) 16px 48px !important;
          background: var(--curri-canvas) !important;
        }
      }

      .curri-page-gap {
        display: block;
      }

      .curri-sheet {
        position: absolute;
        left: 0;
        right: 0;
        z-index: 3;
        border-radius: 2px;
        box-shadow: ${theme.shadow};
        pointer-events: none;
      }

      .curri-page-band {
        position: absolute;
        left: 0;
        right: 0;
        z-index: 2;
        background: var(--curri-canvas);
        pointer-events: none;
      }

      /* Above its sheet, at one size whatever the zoom */
      .curri-page-label {
        position: absolute;
        left: 0;
        z-index: 4;
        padding-bottom: calc(7px / var(--curri-zoom, 1));
        transform: translateY(-100%);
        font: 500 calc(11px / var(--curri-zoom, 1)) / 1 "Geist Mono", ui-monospace, "SFMono-Regular", Consolas, monospace;
        color: var(--curri-canvas-muted);
        pointer-events: none;
        user-select: none;
      }

      .curri-page-rule {
        position: absolute;
        left: 0;
        right: 0;
        z-index: 2;
        border-top: 1px dashed ${paper.pageRule};
        pointer-events: none;
      }
    `;
  }

  /**
   * The slim scrollbar the app's own scroll areas have (`thinScrollbarSx`), for every scroller in
   * the frame, the document's own included: a 10px track, a pill thumb inset by a transparent
   * border, no arrow buttons. The standard `scrollbar-width` and `scrollbar-color` stay inside
   * `@supports not selector(::-webkit-scrollbar)`, because Chromium 121+ ignores the
   * `::-webkit-scrollbar` rules on an element that sets either of them. Screen only: it is sent
   * to the on-screen frame and is not part of the CV's PDF or its server render.
   */
  static generateScrollbarCSS(theme: PageTheme): string {
    return `
      ::-webkit-scrollbar {
        width: ${FRAME_SCROLLBAR_PX}px;
        height: ${FRAME_SCROLLBAR_PX}px;
      }

      ::-webkit-scrollbar-track {
        background-color: transparent;
      }

      /* The transparent border insets the thumb: the visible pill is about 6px */
      ::-webkit-scrollbar-thumb {
        background-color: ${theme.scrollbarThumb};
        border: 2px solid transparent;
        background-clip: padding-box;
        border-radius: 5px;
      }

      ::-webkit-scrollbar-thumb:hover {
        background-color: ${theme.scrollbarThumbHover};
      }

      ::-webkit-scrollbar-button {
        display: none;
        width: 0;
        height: 0;
      }

      ::-webkit-scrollbar-corner {
        background-color: transparent;
      }

      @supports not selector(::-webkit-scrollbar) {
        html {
          scrollbar-width: thin;
          scrollbar-color: ${theme.scrollbarThumb} transparent;
        }
      }
    `;
  }

  /**
   * The overlays on the paper: hover and editing rings (only lines respond,
   * never whole entries), Curri's tracked changes with their Accept and Undo,
   * the skeleton and reveal while Curri writes, and the keyword marks. They
   * read the paper colours `generatePageBreakCSS` sets and move with the
   * theme's motion, or not at all under reduced motion.
   */
  static generateInlineEditCSS(enableInlineEdit: boolean): string {
    const lines = enableInlineEdit
      ? `
      .editable-content {
        position: relative;
        min-height: 1.2em;
        border-radius: 2px;
        cursor: text;
        transition: box-shadow var(--curri-fast) var(--curri-ease), background-color var(--curri-fast) var(--curri-ease);
      }

      /* The rings stay 2px on screen at any zoom */
      .editable-content:hover {
        box-shadow: 0 0 0 calc(2px / var(--curri-zoom, 1)) var(--curri-hover);
      }

      .editable-content.editing {
        z-index: 1;
        background-color: var(--curri-edit-bg);
        box-shadow: 0 0 0 calc(2px / var(--curri-zoom, 1)) var(--curri-accent) !important;
        cursor: text;
      }

      .editable-content:focus {
        outline: none;
      }

      .editable-content.editing:empty::before {
        content: attr(data-placeholder);
        color: var(--curri-muted);
      }

      /*
       * The photo spot: clicking it asks for a photo, with the same ring as a line.
       * Its shape is the template's, so no radius here. A clip-path shape cuts the
       * ring off, so the photo also dims a little.
       */
      .editable-photo {
        cursor: pointer;
        transition: box-shadow var(--curri-fast) var(--curri-ease), filter var(--curri-fast) var(--curri-ease);
      }

      .editable-photo:hover {
        box-shadow: 0 0 0 calc(2px / var(--curri-zoom, 1)) var(--curri-hover);
        filter: brightness(0.92);
      }

      /* A line with a pending change or being rewritten, and every line while Curri writes, waits */
      .editable-content[data-curri-pending],
      .editable-content[data-curri-rewriting],
      body.curri-writing .editable-content {
        cursor: default;
      }

      .editable-content[data-curri-pending]:hover,
      .editable-content[data-curri-rewriting]:hover,
      body.curri-writing .editable-content:hover {
        box-shadow: none;
      }
    `
      : `
      .editable-content {
        cursor: default;
        position: relative;
      }
    `;

    return `${lines}
      /* Said aloud, not drawn: "Removed:" and "Added:" before the old and the new text */
      .curri-sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        clip-path: inset(50%);
        white-space: nowrap;
      }

      del.curri-del {
        font-size: 1em;
        color: var(--curri-del-ink);
        background: var(--curri-del-bg);
        text-decoration: line-through;
        transition: font-size var(--curri-base) var(--curri-ease), opacity var(--curri-base) var(--curri-ease),
          color var(--curri-base) var(--curri-ease), background-color var(--curri-base) var(--curri-ease);
      }

      ins.curri-ins {
        font-size: 1em;
        text-decoration: none;
        background: var(--curri-ins-bg);
        box-shadow: inset 0 -1px 0 var(--curri-ins-line);
        transition: font-size var(--curri-base) var(--curri-ease), opacity var(--curri-base) var(--curri-ease),
          background-color var(--curri-base) var(--curri-ease), box-shadow var(--curri-base) var(--curri-ease);
      }

      /* Sized to the CV's text, which runs about 4/3 larger in CSS px than the prototype's points */
      .curri-review {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-left: 8px;
        vertical-align: 1px;
        white-space: nowrap;
        transition: opacity var(--curri-fast) var(--curri-ease);
      }

      .curri-review button {
        height: 25px;
        padding: 0 9px;
        border-radius: 7px;
        border: 1px solid var(--curri-review-line);
        background: var(--curri-paper);
        color: var(--curri-ink);
        font: 600 12.5px/1 var(--curri-ui-font);
        cursor: pointer;
        transition: background-color var(--curri-fast) var(--curri-ease), border-color var(--curri-fast) var(--curri-ease);
      }

      .curri-review button:hover {
        border-color: var(--curri-muted);
      }

      .curri-review button.curri-accept {
        background: var(--curri-ink);
        border-color: var(--curri-ink);
        color: var(--curri-paper);
      }

      .curri-review button:focus-visible {
        outline: 2px solid var(--curri-accent);
        outline-offset: 2px;
      }

      .curri-review button[aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }

      /* Accept folds the old text away; Undo folds Curri's away and clears the strike */
      .curri-accepting del.curri-del,
      .curri-undoing ins.curri-ins {
        font-size: 0;
        opacity: 0;
      }

      .curri-accepting ins.curri-ins {
        background-color: transparent;
        box-shadow: none;
      }

      .curri-undoing del.curri-del {
        color: inherit;
        background-color: transparent;
        text-decoration-color: transparent;
      }

      .curri-accepting .curri-review,
      .curri-undoing .curri-review {
        opacity: 0;
      }

      /* While Curri writes: the sections still to come, then each section as it arrives */
      .curri-skeleton,
      .curri-skeleton-ghost {
        height: 140px;
        margin-top: 20px;
        border-radius: 4px;
        background: repeating-linear-gradient(to bottom, var(--curri-skeleton) 0 11px, transparent 11px 20px);
      }

      .curri-skeleton {
        animation: curri-shimmer var(--curri-pulse) ease-in-out infinite;
      }

      .curri-skeleton + .curri-skeleton {
        height: 100px;
      }

      @keyframes curri-shimmer {
        50% { opacity: 0.45; }
      }

      /* A line Curri is rewriting: tinted in Curri's insert colour, a soft glint of paper sweeping across it */
      [data-curri-rewriting] {
        border-radius: 2px;
        background-color: var(--curri-ins-bg);
        background-image: linear-gradient(
          100deg,
          transparent 30%,
          color-mix(in srgb, var(--curri-paper) 75%, transparent) 50%,
          transparent 70%
        );
        background-repeat: no-repeat;
        background-size: 200% 100%;
        animation: curri-rewriting var(--curri-pulse) var(--curri-ease) infinite;
      }

      @keyframes curri-rewriting {
        from { background-position: 150% 0; }
        to { background-position: -50% 0; }
      }

      /* A rewrite that failed: a small note at the end of the line, with Retry; a long one wraps */
      .curri-rewrite-error {
        margin-left: 8px;
        color: var(--curri-del-ink);
        font: 500 12.5px/1.5 var(--curri-ui-font);
      }

      .curri-rewrite-error button {
        margin-left: 6px;
        vertical-align: 1px;
        height: 25px;
        padding: 0 9px;
        border-radius: 7px;
        border: 1px solid var(--curri-review-line);
        background: var(--curri-paper);
        color: var(--curri-ink);
        font: 600 12.5px/1 var(--curri-ui-font);
        cursor: pointer;
      }

      .curri-rewrite-error button:hover {
        border-color: var(--curri-muted);
      }

      .curri-rewrite-error button:focus-visible {
        outline: 2px solid var(--curri-accent);
        outline-offset: 2px;
      }

      /* Moved down under new text: it fades in there (the controller sets both delays, and the
         pulse's keeps its phase when the skeleton is drawn again) */
      .curri-skeleton.curri-skeleton-in {
        animation: curri-skeleton-in var(--curri-reveal) var(--curri-ease) both,
          curri-shimmer var(--curri-pulse) ease-in-out infinite;
      }

      @keyframes curri-skeleton-in {
        from { filter: opacity(0); }
      }

      /* Where the new text appears, the skeleton that stood there fades out over it */
      .curri-skeleton-ghost {
        position: absolute;
        z-index: 1;
        margin: 0;
        pointer-events: none;
        animation: curri-ghost-out var(--curri-reveal) var(--curri-ease) forwards;
      }

      @keyframes curri-ghost-out {
        to { opacity: 0; }
      }

      /* What Curri just wrote: each block fades in with a slight rise and a blur clearing,
         and its lines rise one after another (the controller sets each delay); the block
         alone fades and blurs, so the separators between its lines come in with them */
      .curri-reveal {
        animation: curri-reveal var(--curri-reveal) var(--curri-ease) both;
      }

      @keyframes curri-reveal {
        from { opacity: 0; filter: blur(6px); transform: translateY(6px); }
      }

      .curri-reveal-line {
        animation: curri-reveal-line var(--curri-reveal) var(--curri-ease) both;
      }

      /* A line whose block changed under it fades on from the block's start and rises from its own */
      .curri-reveal.curri-reveal-line {
        animation: curri-reveal var(--curri-reveal) var(--curri-ease) both,
          curri-reveal-line var(--curri-reveal) var(--curri-ease) both;
      }

      /* The rise is a translate, so it adds to the block's own transform */
      @keyframes curri-reveal-line {
        from { translate: 0 5px; }
      }

      mark.curri-kw {
        color: inherit;
        background-color: transparent;
        background-image: linear-gradient(var(--curri-mark), var(--curri-mark));
        background-repeat: no-repeat;
        background-size: 100% 100%;
        border-radius: 2px;
      }

      /* A keyword in a new line sweeps in once its line has settled */
      mark.curri-kw.curri-sweep {
        animation: curri-sweep var(--curri-sweep) var(--curri-ease) both;
      }

      @keyframes curri-sweep {
        from { background-size: 0% 100%; }
      }

      @media (prefers-reduced-motion: reduce) {
        .editable-content, .editable-photo, del.curri-del, ins.curri-ins, .curri-review, .curri-review button {
          transition: none !important;
        }
        .curri-skeleton, .curri-reveal, .curri-reveal-line, mark.curri-kw.curri-sweep {
          animation: none !important;
        }
        [data-curri-rewriting] {
          animation: none !important;
          background-image: none;
        }
        .curri-skeleton-ghost {
          display: none;
        }
      }
    `;
  }

  /**
   * Generate zoom CSS that scales the document content
   */
  static generateZoomCSS(zoomLevel: number): string {
    // Apply zoom by scaling the entire body content
    // Keep body at normal size and let the .a4-page handle centering
    
    return `
      /* Zoom CSS - scales document content; --curri-zoom keeps the page labels one size */
      :root {
        --curri-zoom: ${zoomLevel};
      }

      body {
        zoom: ${zoomLevel};
      }
    `;
  }
}

export default StyleGenerator;
