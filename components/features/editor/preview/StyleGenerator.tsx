import { IStyleVariables } from "@/types/style.types";
import { ZoomLevel } from "./PreviewToolbar";

/**
 * Utility class for generating CSS from style variables and preview modes
 */
export class StyleGenerator {
  /**
   * Generate CSS variables from style configuration
   */
  static generateCSS(styleVars: IStyleVariables): string {
    const cssVariables = Object.entries({
      // Typography
      "--font-family": styleVars.typography.fontFamily,
      "--font-size-base": styleVars.typography.fontSize.base,
      "--font-size-heading1": styleVars.typography.fontSize.heading1,
      "--font-size-heading2": styleVars.typography.fontSize.heading2,
      "--font-size-heading3": styleVars.typography.fontSize.heading3,
      "--font-size-small": styleVars.typography.fontSize.small,
      "--font-weight-normal": styleVars.typography.fontWeight.normal,
      "--font-weight-bold": styleVars.typography.fontWeight.bold,
      "--font-weight-light": styleVars.typography.fontWeight.light,
      "--line-height": styleVars.typography.lineHeight,
      "--letter-spacing": styleVars.typography.letterSpacing,

      // Colors
      "--color-primary": styleVars.colors.primary,
      "--color-secondary": styleVars.colors.secondary,
      "--color-accent": styleVars.colors.accent,
      "--color-text-primary": styleVars.colors.text.primary,
      "--color-text-secondary": styleVars.colors.text.secondary,
      "--color-text-disabled": styleVars.colors.text.disabled,
      "--color-background-primary": styleVars.colors.background.primary,
      "--color-background-secondary": styleVars.colors.background.secondary,
      "--color-background-paper": styleVars.colors.background.paper,
      "--color-border": styleVars.colors.border,

      // Layout
      "--margin-page": styleVars.layout.margin.page,
      "--margin-section": styleVars.layout.margin.section,
      "--margin-element": styleVars.layout.margin.element,
      "--padding-page": styleVars.layout.padding.page,
      "--padding-section": styleVars.layout.padding.section,
      "--padding-element": styleVars.layout.padding.element,
      "--spacing-xs": styleVars.layout.spacing.xs,
      "--spacing-sm": styleVars.layout.spacing.sm,
      "--spacing-md": styleVars.layout.spacing.md,
      "--spacing-lg": styleVars.layout.spacing.lg,
      "--spacing-xl": styleVars.layout.spacing.xl,
      "--border-radius": styleVars.layout.borderRadius,
      "--border-width": styleVars.layout.borderWidth,

      // Breakpoints
      "--breakpoint-mobile": styleVars.breakpoints.mobile,
      "--breakpoint-tablet": styleVars.breakpoints.tablet,
      "--breakpoint-desktop": styleVars.breakpoints.desktop,
    })
      .map(([property, value]) => `  ${property}: ${value};`)
      .join("\n");

    return `:root {\n${cssVariables}\n}`;
  }

  /**
   * Generate mode-specific CSS styles
   */
  static generateModeCSS(): string {
    // Preview mode has been removed, returning default web styles (empty string)
    return "";
  }

  /**
   * Generate CSS variable compatibility fixes
   */
  static generateCompatibilityCSS(): string {
    return `
      /* CSS Variable Name Compatibility Fixes */
      :root {
        /* Font size aliases */
        --font-size-h1: var(--font-size-heading1);
        --font-size-h2: var(--font-size-heading2);
        --font-size-h3: var(--font-size-heading3);
        
        /* Background color aliases */
        --color-bg-paper: var(--color-background-paper);
        --color-bg-primary: var(--color-background-primary);
        --color-bg-secondary: var(--color-background-secondary);
        
        /* Font weight aliases */
        --font-weight-semibold: var(--font-weight-bold);
      }
    `;
  }

  /**
   * Generate page break visualization CSS
   */
  static generatePageBreakCSS(
    showPageBreaks: boolean = true,
    pageHeight: number = 1123 // A4 height in pixels
  ): string {
    if (!showPageBreaks) {
      return `
        .page-break-indicator {
          display: none !important;
        }
      `;
    }

    return `
      /* Page break visualization */
      .page-break-indicator {
        position: relative;
        height: 0;
        border-top: 2px dashed #e0e0e0;
        margin: 0;
        z-index: 10;
      }
      
      .page-break-indicator::before {
        content: 'Page Break';
        position: absolute;
        right: 8px;
        top: -12px;
        background: #f5f5f5;
        color: #666;
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 3px;
        border: 1px solid #e0e0e0;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      }
      
      /* Page container styling */
      .page-container {
        position: relative;
        min-height: ${pageHeight}px;
        page-break-after: always;
      }
      
      .page-container:not(:last-child) {
        border-bottom: 2px dashed #e0e0e0;
        margin-bottom: 20px;
        padding-bottom: 20px;
      }
      
      /* Page number indicator */
      .page-number {
        position: absolute;
        top: -15px;
        left: 8px;
        background: #2196F3;
        color: white;
        font-size: 10px;
        padding: 2px 8px;
        border-radius: 12px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-weight: 500;
      }
    `;
  }

  /**
   * Generate preview-specific CSS styles
   */
  static generateInlineEditCSS(
    enableInlineEdit: boolean,
    primaryColor: string = "#1976d2"
  ): string {
    return `
      /* Inline edit styles */
      .editable-content {
        transition: border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease;
        cursor: ${enableInlineEdit ? "pointer" : "default"};
        position: relative;
        min-height: 1.2em;
      }
      
      .editable-content:hover {
        border: 1px solid ${
          enableInlineEdit ? primaryColor + "80" : "transparent"
        };
      }
        
      .editable-content.editing {
        border: 1px solid ${primaryColor} !important;
        outline: none;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        z-index: 1000;
        padding: 4px;
        border-radius: 4px;
      }
      
      /* Visual feedback for editable areas */
      .editable-content::before {
        content: '✎';
        position: absolute;
        top: -8px;
        right: -8px;
        background: ${primaryColor};
        color: white;
        border-radius: 50%;
        width: 16px;
        height: 16px;
        font-size: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.2s ease;
        pointer-events: none;
      }
      
      .editable-content:hover::before {
        opacity: ${enableInlineEdit ? "1" : "0"};
      }
    `;
  }
}

export default StyleGenerator;
