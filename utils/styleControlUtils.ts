/**
 * Utility functions for analyzing style values and determining appropriate UI controls
 * This enables the StyleEditor to dynamically generate appropriate inputs for any style structure
 */

// Control types that the StyleEditor can render
export type StyleControlType =
  | "SLIDER_UNIT" // For values with numeric + unit (e.g., "16px", "1.5rem")
  | "COLOR" // For color values (#hex, rgb(), hsl(), named colors)
  | "FONT_SELECT" // For font family properties
  | "TEXT" // Fallback for any other string values
  | "NUMBER" // For pure numeric values
  | "SELECT"; // For predefined option sets

// Parsed value structure for controls that need both value and unit
export interface ParsedUnitValue {
  value: number;
  unit: string;
}

// Configuration for select controls
export interface SelectOption {
  label: string;
  value: string;
}

// Control configuration returned by analysis
export interface StyleControlConfig {
  type: StyleControlType;

  // For SLIDER_UNIT controls
  parsedValue?: ParsedUnitValue;
  supportedUnits?: readonly string[];
  min?: number;
  max?: number;
  step?: number;

  // For SELECT controls
  options?: SelectOption[];

  // General properties
  label?: string;
  placeholder?: string;
}

/**
 * Regular expressions for detecting different value types
 */
const PATTERNS = {
  // CSS unit values (number + unit)
  UNIT_VALUE:
    /^(-?\d*\.?\d+)\s*(px|rem|em|%|vh|vw|pt|pc|in|cm|mm|ex|ch|vmin|vmax)$/i,

  // Color patterns
  HEX_COLOR: /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
  RGB_COLOR: /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i,
  RGBA_COLOR: /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*[\d.]+\s*\)$/i,
  HSL_COLOR: /^hsl\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*\)$/i,
  HSLA_COLOR: /^hsla\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*,\s*[\d.]+\s*\)$/i,

  // Pure numbers
  NUMBER: /^-?\d*\.?\d+$/,

  // Font families (heuristic: contains common font keywords or quoted strings)
  FONT_FAMILY:
    /font.*family|serif|sans.*serif|monospace|cursive|fantasy|"[^"]*"|'[^']*'/i,
} as const;

/**
 * Common font families for the font select dropdown
 */
const FONT_FAMILY_OPTIONS: SelectOption[] = [
  { label: "System Default", value: "system-ui, -apple-system, sans-serif" },
  { label: "Inter", value: "Inter, system-ui, -apple-system, sans-serif" },
  { label: "Roboto", value: "Roboto, system-ui, -apple-system, sans-serif" },
  {
    label: "Open Sans",
    value: '"Open Sans", system-ui, -apple-system, sans-serif',
  },
  { label: "Poppins", value: "Poppins, system-ui, -apple-system, sans-serif" },
  {
    label: "Montserrat",
    value: "Montserrat, system-ui, -apple-system, sans-serif",
  },
  {
    label: "Source Sans Pro",
    value: '"Source Sans Pro", system-ui, -apple-system, sans-serif',
  },
  { label: "Lato", value: "Lato, system-ui, -apple-system, sans-serif" },
  { label: "Nunito", value: "Nunito, system-ui, -apple-system, sans-serif" },
  { label: "Playfair Display", value: '"Playfair Display", Georgia, serif' },
  { label: "Merriweather", value: "Merriweather, Georgia, serif" },
  { label: "Georgia", value: 'Georgia, "Times New Roman", Times, serif' },
  { label: "Times New Roman", value: '"Times New Roman", Times, serif' },
  { label: "Monaco", value: 'Monaco, "Lucida Console", monospace' },
  { label: "Consolas", value: 'Consolas, Monaco, "Lucida Console", monospace' },
];

/**
 * Named CSS colors for validation and suggestions
 */
const NAMED_COLORS = new Set([
  "black",
  "white",
  "red",
  "green",
  "blue",
  "yellow",
  "orange",
  "purple",
  "pink",
  "brown",
  "gray",
  "grey",
  "cyan",
  "magenta",
  "lime",
  "maroon",
  "navy",
  "olive",
  "silver",
  "teal",
  "aqua",
  "fuchsia",
  "transparent",
]);

/**
 * Unit configurations for different measurement types
 */
const UNIT_CONFIGS = {
  // Font sizes
  fontSize: {
    supportedUnits: ["px", "rem", "em", "pt", "%"],
    defaultUnit: "pt",
    min: 1,
    max: 72,
    step: 1,
  },
  // Spacing values (margin, padding, gap, etc.)
  spacing: {
    supportedUnits: ["px", "rem", "em", "%"],
    defaultUnit: "rem",
    min: 0,
    max: 1000,
    step: 0.25,
  },
  // Line height (usually unitless or em)
  lineHeight: {
    supportedUnits: ["", "em"],
    defaultUnit: "",
    min: 0.8,
    max: 3,
    step: 0.1,
  },
  // Border radius
  borderRadius: {
    supportedUnits: ["px", "rem", "em", "%"],
    defaultUnit: "px",
    min: 0,
    max: 50,
    step: 1,
  },
  // Border width
  borderWidth: {
    supportedUnits: ["px", "rem", "em"],
    defaultUnit: "px",
    min: 0,
    max: 10,
    step: 0.5,
  },
} as const;

/**
 * Main function to analyze a key-value pair and return appropriate control configuration
 */
export function getControlType(
  key: string,
  value: string | number
): StyleControlConfig {
  // Handle non-string values
  if (typeof value !== "string") {
    if (typeof value === "number") {
      return {
        type: "NUMBER",
        label: humanizeKey(key),
      };
    }
    // For objects or other types, fall back to text representation
    return {
      type: "TEXT",
      label: humanizeKey(key),
      placeholder: "Enter value...",
    };
  }

  const stringValue = value.trim();
  if (!stringValue) {
    return {
      type: "TEXT",
      label: humanizeKey(key),
      placeholder: "Enter value...",
    };
  }

  // Check for font family
  if (isFontFamilyKey(key) || PATTERNS.FONT_FAMILY.test(stringValue)) {
    return {
      type: "FONT_SELECT",
      options: FONT_FAMILY_OPTIONS,
      label: humanizeKey(key),
    };
  }

  // Check for colors
  if (isColor(stringValue)) {
    return {
      type: "COLOR",
      label: humanizeKey(key),
    };
  }

  // Check for unit values (size, spacing, etc.)
  const unitMatch = stringValue.match(PATTERNS.UNIT_VALUE);
  if (unitMatch) {
    const [, valueStr, unit] = unitMatch;
    const parsedValue: ParsedUnitValue = {
      value: parseFloat(valueStr),
      unit: unit.toLowerCase(),
    };

    // Determine unit configuration based on key name
    const unitConfig = getUnitConfigForKey(key);

    return {
      type: "SLIDER_UNIT",
      parsedValue,
      supportedUnits: unitConfig.supportedUnits,
      min: unitConfig.min,
      max: unitConfig.max,
      step: unitConfig.step,
      label: humanizeKey(key),
    };
  }

  // Check for pure numbers
  if (PATTERNS.NUMBER.test(stringValue)) {
    return {
      type: "NUMBER",
      label: humanizeKey(key),
    };
  }

  // Default to text input for any other string values
  return {
    type: "TEXT",
    label: humanizeKey(key),
    placeholder: "Enter value...",
  };
}

/**
 * Check if a key name suggests it's a font family property
 */
function isFontFamilyKey(key: string): boolean {
  const lowerKey = key.toLowerCase();
  return lowerKey.includes("font") && lowerKey.includes("family");
}

/**
 * Check if a string value represents a color
 */
function isColor(value: string): boolean {
  const lowerValue = value.toLowerCase();

  return (
    PATTERNS.HEX_COLOR.test(value) ||
    PATTERNS.RGB_COLOR.test(value) ||
    PATTERNS.RGBA_COLOR.test(value) ||
    PATTERNS.HSL_COLOR.test(value) ||
    PATTERNS.HSLA_COLOR.test(value) ||
    NAMED_COLORS.has(lowerValue)
  );
}

/**
 * Get unit configuration based on key name patterns
 */
function getUnitConfigForKey(key: string): {
  supportedUnits: readonly string[];
  defaultUnit: string;
  min: number;
  max: number;
  step: number;
} {
  const lowerKey = key.toLowerCase();

  if (lowerKey.includes("font") && lowerKey.includes("size")) {
    return UNIT_CONFIGS.fontSize;
  }

  if (lowerKey.includes("line") && lowerKey.includes("height")) {
    return UNIT_CONFIGS.lineHeight;
  }

  if (lowerKey.includes("border") && lowerKey.includes("radius")) {
    return UNIT_CONFIGS.borderRadius;
  }

  if (lowerKey.includes("border") && lowerKey.includes("width")) {
    return UNIT_CONFIGS.borderWidth;
  }

  // Default to spacing configuration for margin, padding, gap, etc.
  return UNIT_CONFIGS.spacing;
}

/**
 * Convert a camelCase or snake_case key to a human-readable label
 */
function humanizeKey(key: string): string {
  return (
    key
      // Convert snake_case to spaces
      .replace(/_/g, " ")
      // Convert camelCase to spaces
      .replace(/([A-Z])/g, " $1")
      // Capitalize first letter of each word
      .replace(/\b\w/g, (match) => match.toUpperCase())
      // Clean up multiple spaces
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * Parse a unit value string into value and unit components
 */
export function parseUnitValue(valueStr: string): ParsedUnitValue | null {
  const match = valueStr.match(PATTERNS.UNIT_VALUE);
  if (!match) return null;

  const [, value, unit] = match;
  return {
    value: parseFloat(value),
    unit: unit.toLowerCase(),
  };
}

/**
 * Combine a numeric value and unit back into a CSS value string
 */
export function formatUnitValue(parsedValue: ParsedUnitValue): string {
  const { value, unit } = parsedValue;
  return `${value}${unit}`;
}

/**
 * Validate if a unit is supported for a given control type
 */
export function isUnitSupported(
  unit: string,
  supportedUnits: string[]
): boolean {
  return supportedUnits.includes(unit.toLowerCase());
}

/**
 * Get suggested units based on the key name
 */
export function getSuggestedUnits(key: string): readonly string[] {
  const config = getUnitConfigForKey(key);
  return config.supportedUnits;
}
