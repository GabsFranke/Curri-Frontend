import { IStyleVariables } from "@/types/style.types";
import merge from "lodash/merge";

/**
 * Default styles fallback for CV styling
 */
export const DEFAULT_STYLES: IStyleVariables = {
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
    primary: "#000000",
    secondary: "#666666",
    accent: "#0066cc",
    text: {
      primary: "#000000",
      secondary: "#666666",
      disabled: "#999999",
    },
    background: {
      primary: "#ffffff",
      secondary: "#f5f5f5",
      paper: "#ffffff",
    },
    border: "#cccccc",
  },
  layout: {
    margin: {
      page: "20px",
      section: "16px",
      element: "8px",
    },
    padding: {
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
    borderRadius: "4px",
    borderWidth: "1px",
  },
  breakpoints: {
    mobile: "768px",
    tablet: "1024px",
    desktop: "1200px",
  },
};

/**
 * Merges multiple style objects with proper deep merging of nested properties.
 * This function ensures consistent style merging across the application.
 *
 * @param baseStyles - The base style variables (usually DEFAULT_STYLES)
 * @param templateStyles - Style variables from the template
 * @param overrides - User-defined style overrides
 * @returns Combined IStyleVariables with properly merged nested objects
 */
export const mergeStyles = (
  baseStyles: IStyleVariables = DEFAULT_STYLES,
  templateStyles: Partial<IStyleVariables> = {},
  ...overrides: Partial<IStyleVariables>[]
): IStyleVariables => {
  // Use Lodash's merge for a robust deep merge.
  // Pass an empty object as the first argument to ensure immutability.
  return merge({}, baseStyles, templateStyles, ...overrides);
};

/**
 * Utility function to extract effective styles from CV metadata with proper fallbacks
 */
export const getEffectiveStyles = (
  templateStyles?: Partial<IStyleVariables>,
  styleOverrides?: Partial<IStyleVariables>
): IStyleVariables => {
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
  currentOverrides: Partial<IStyleVariables> = {}
): boolean => {
  return Object.keys(currentOverrides).length > 0;
};
