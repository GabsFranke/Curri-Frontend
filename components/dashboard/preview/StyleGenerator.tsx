import { AVAILABLE_FONTS, FontDefinition } from "@/config/fonts";
import { StyleVariables } from "@/types/style.types";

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
   * Generate A4 page constraint CSS to match PDF output exactly
   * A4 dimensions: 210mm x 297mm (8.27" x 11.69")
   * PDF margins: top/bottom 10mm, left/right 15mm
   * Content area: 180mm x 277mm
   */
  static generateA4ConstraintCSS(): string {
    return `
      /* A4 Constraint CSS */
      body {
        margin: 0;
        padding: 0;
        background: #f5f5f5;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        /* Ensure consistent font rendering */
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        text-rendering: optimizeLegibility;
      }
      
      /* A4 page container */
      .a4-page {
        width: 210mm;
        min-height: 297mm;
        margin: 20px auto;
        background: white;
        box-shadow: 0 4px 8px rgba(0,0,0,0.1);
        position: relative;
        overflow: hidden;
      }
      
      /* Content area with exact PDF margins: top/bottom 10mm, left/right 15mm */
      .a4-content {
        width: 100%;
        min-height: calc(297mm - 20mm); /* 297mm - (10mm top + 10mm bottom) */
        box-sizing: border-box;
        overflow-wrap: break-word;
        word-wrap: break-word;
      }
      
      /* Print optimizations */
      @media print {
        body {
          background: white;
        }
        
        .a4-page {
          margin: 0;
          box-shadow: none;
          page-break-after: always;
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
   * Generate page break visualization CSS with accurate PDF dimensions
   */
  static generatePageBreakCSS(showPageBreaks: boolean = true): string {
    if (!showPageBreaks) {
      return `
        .page-break-indicator {
          display: none !important;
        }
      `;
    }

    // Calculate exact content height matching PDF generation
    // A4: 297mm height - 10mm top margin - 10mm bottom margin = 277mm content height
    const contentHeightMm = 277;

    return `
      /* Page break visualization with PDF-accurate dimensions */
      .page-break-indicator {
        position: relative;
        height: 0;
        border-top: 2px dashed #ff5722;
        margin: 0;
        z-index: 10;
        width: 100%;
        box-sizing: border-box;
      }
      
      .page-break-indicator::before {
        content: 'PDF Page Break';
        position: absolute;
        right: 8px;
        top: -12px;
        background: #ff5722;
        color: white;
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 3px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-weight: 500;
      }
      
      /* Page container styling with exact PDF content height */
      .page-container {
        position: relative;
        min-height: ${contentHeightMm}mm;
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
    if (!enableInlineEdit) {
      return `
        /* Inline edit disabled */
        .editable-content {
          cursor: default;
          position: relative;
        }
      `;
    }

    // Extract RGB values from hex color for rgba usage
    const hexToRgb = (hex: string) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result
        ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16),
          }
        : { r: 25, g: 118, b: 210 }; // fallback to default blue
    };

    const rgb = hexToRgb(primaryColor);

    return `
      /* Inline edit styles - elegant and professional */
      .editable-content {
        transition: background-color 0.15s cubic-bezier(0.4, 0, 0.2, 1),
                    box-shadow 0.15s cubic-bezier(0.4, 0, 0.2, 1);
        cursor: text;
        position: relative;
        min-height: 1.2em;
        border-radius: 4px;
        /* Use box-shadow instead of border to avoid layout shift */
        box-shadow: 0 0 0 1px transparent;
      }
      
      .editable-content:hover {
        transform: scale(1.01);
        cursor: pointer;
        background-color: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.08);
        box-shadow: 0 0 0 1px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.2);
      }
        
      .editable-content.editing {
        cursor: text;
        background-color: #ffffff !important;
        box-shadow: 0 0 0 1px ${primaryColor}, 
                    0 0 0 4px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.08),
                    0 2px 8px rgba(0, 0, 0, 0.08) !important;
        z-index: 10;
        border-radius: 4px;
      }
      
      .editable-content:focus {
        outline: none;
      }

     [data-deletable-item]:hover {
       background-color: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.08);
       box-shadow: 0 0 0 1px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.2);
       border-radius: 4px;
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
      /* Zoom CSS - scales document content */
      body {
        zoom: ${zoomLevel};
      }
    `;
  }
}

export default StyleGenerator;
