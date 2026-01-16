import { StyleVariables } from "@/types/style.types";
import merge from "lodash/merge";

/**
 * Default styles using new user-centric structure
 */
export const DEFAULT_STYLES: StyleVariables = {
  typography: {
    fontFamily: "Arial, sans-serif",
    fontSize: {
      base: "14px",
      heading1: "24px",
      heading2: "20px",
      heading3: "16px",
      small: "12px",
    },
    fontWeight: {
      normal: "400",
      bold: "700",
      light: "300",
    },
    lineHeight: "1.5",
    letterSpacing: "0px",
  },
  colors: {
    theme: {
      primary: "#000000",
      secondary: "#666666",
      accent: "#0066cc",
    },
    text: {
      primary: "#000000",
      secondary: "#666666",
      disabled: "#999999",
    },
    backgrounds: {
      primary: "#ffffff",
      secondary: "#f5f5f5",
      paper: "#ffffff",
    },
    border: "#cccccc",
  },
  layout: {
    margins: {
      page: "20px",
      section: "16px",
      element: "8px",
    },
    paddings: {
      page: "40px",
      section: "20px",
      element: "10px",
    },
    spacing: {
      xs: "4px",
      sm: "8px",
      md: "16px",
      lg: "24px",
      xl: "32px",
    },
    borders: {
      radius: "4px",
      width: "1px",
    },
  },
};

/**
 * Merges multiple style objects with proper deep merging of nested properties.
 * This function ensures consistent style merging across the application.
 *
 * @param baseStyles - The base style variables (usually DEFAULT_STYLES)
 * @param templateStyles - Style variables from the template
 * @param overrides - User-defined style overrides
 * @returns Combined StyleVariables with properly merged nested objects
 */
export const mergeStyles = (
  baseStyles: StyleVariables = DEFAULT_STYLES,
  templateStyles: Partial<StyleVariables> = {},
  ...overrides: Partial<StyleVariables>[]
): StyleVariables => {
  // Use Lodash's merge for a robust deep merge.
  // Pass an empty object as the first argument to ensure immutability.
  return merge({}, baseStyles, templateStyles, ...overrides);
};

/**
 * Utility function to extract effective styles from CV metadata with proper fallbacks
 */
export const getEffectiveStyles = (
  templateStyles?: Partial<StyleVariables>,
  styleOverrides?: Partial<StyleVariables>
): StyleVariables => {
  return mergeStyles(
    DEFAULT_STYLES,
    templateStyles || {},
    styleOverrides || {}
  );
};

/**
 * Check if style overrides differ from template defaults
 */
export const hasStyleOverrides = (
  currentOverrides: Partial<StyleVariables> = {}
): boolean => {
  return Object.keys(currentOverrides).length > 0;
};
