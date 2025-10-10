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

  // Unitless numbers (like line-height multipliers)
  UNITLESS_NUMBER: /^-?\d*\.?\d+$/,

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

import { AVAILABLE_FONTS } from "@/config/fonts";
import { getLiveUnitInPixels } from "./domMeasurement";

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
 * Note: step values here will be overridden by dynamic calculation when used
 */
const UNIT_CONFIGS = {
  // Font sizes
  fontSize: {
    supportedUnits: ["px", "rem", "em", "pt", "%"] as const,
    defaultUnit: "pt",
    min: 1,
    max: 72,
    step: 1, // Will be overridden by calculateDynamicStep
  },
  // Spacing values (margin, padding, gap, etc.)
  spacing: {
    supportedUnits: ["px", "rem", "em", "%"] as const,
    defaultUnit: "rem",
    min: 0,
    max: 1000,
    step: 0.25, // Will be overridden by calculateDynamicStep
  },
  // Line height (usually unitless or em)
  lineHeight: {
    supportedUnits: ["", "em"] as const,
    defaultUnit: "",
    min: 0.8,
    max: 3,
    step: 0.1, // Will be overridden by calculateDynamicStep
  },
  // Border radius
  borderRadius: {
    supportedUnits: ["px", "rem", "em", "%"] as const,
    defaultUnit: "px",
    min: 0,
    max: 50,
    step: 1, // Will be overridden by calculateDynamicStep
  },
  // Border width
  borderWidth: {
    supportedUnits: ["px", "rem", "em"] as const,
    defaultUnit: "px",
    min: 0,
    max: 10,
    step: 0.5, // Will be overridden by calculateDynamicStep
  },
} as const;

/**
 * Main function to analyze a key-value pair and return appropriate control configuration
 * Implements the dynamic range strategy from slider_dynamic_range_strategy.md
 */
export function getControlType(
  key: string,
  value: string | number,
  fullPath?: string // Add optional full path parameter for context
): StyleControlConfig {
  // Handle non-string values
  if (typeof value !== "string") {
    if (typeof value === "number") {
      // If a raw number is passed, check if it's a font weight
      if (isFontWeightContext(key, fullPath)) {
        return {
          type: "NUMBER",
          label: humanizeKey(key),
          min: 100,
          max: 900,
          step: 100,
        };
      }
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
      options: AVAILABLE_FONTS.map(({ label, value }) => ({ label, value })),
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

  // Check for multi-value properties first (e.g., "4px 8px")
  const multiValues = parseMultiValue(stringValue);
  if (multiValues) {
    // Return a special type that will be handled by the parent component
    // The parent will render multiple SLIDER_UNIT controls
    return {
      type: "TEXT", // Placeholder - parent component will handle multi-value rendering
      label: humanizeKey(key),
      placeholder: "Multi-value property",
    };
  }

  // Check for unit values (size, spacing, etc.)
  const unitMatch = stringValue.match(PATTERNS.UNIT_VALUE);
  if (unitMatch) {
    const [, valueStr, unit] = unitMatch;
    const numericValue = parseFloat(valueStr);
    const parsedValue: ParsedUnitValue = {
      value: numericValue,
      unit: unit.toLowerCase(),
    };

    // STRATEGY: If value is 0, use TEXT input only (no slider)
    if (numericValue === 0) {
      return {
        type: "TEXT",
        label: humanizeKey(key),
        placeholder: "Enter value...",
      };
    }

    // Determine unit configuration based on key name
    const unitConfig = getUnitConfigForKey(key);

    // Calculate dynamic range based on the strategy - ONLY ONCE with original value
    const { min, max, step } = calculateDynamicRange(
      numericValue,
      parsedValue.unit,
      key,
      unitConfig
    );

    return {
      type: "SLIDER_UNIT",
      parsedValue,
      supportedUnits: unitConfig.supportedUnits,
      min,
      max,
      step,
      label: humanizeKey(key),
    };
  }

  // Check for pure numbers BEFORE unit values to catch unitless properties
  if (PATTERNS.NUMBER.test(stringValue)) {
    // Check if this is a font weight context
    if (isFontWeightContext(key, fullPath)) {
      return {
        type: "NUMBER",
        label: humanizeKey(key),
        min: 100,
        max: 900,
        step: 100,
      };
    }

    // Default to a simple number control for other unitless numbers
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
 * Check if a key or full path indicates font weight context
 * Supports various naming patterns: font-weight, font_weight, fontWeight
 */
function isFontWeightContext(key: string, fullPath?: string): boolean {
  const lowerKey = key.toLowerCase();
  const lowerPath = fullPath?.toLowerCase() || "";

  // Check direct key patterns
  if (
    lowerKey.includes("fontweight") ||
    lowerKey.includes("font-weight") ||
    lowerKey.includes("font_weight")
  ) {
    return true;
  }

  // Check full path patterns (for nested objects like typography.font_weight.body)
  if (
    lowerPath.includes("fontweight") ||
    lowerPath.includes("font-weight") ||
    lowerPath.includes("font_weight")
  ) {
    return true;
  }

  return false;
}

/**
 * Calculate dynamic range for slider based on the strategy document
 * Implements the algorithm from slider_dynamic_range_strategy.md
 */
function calculateDynamicRange(
  numericValue: number,
  unit: string,
  key: string,
  baseConfig: { min: number; max: number; step: number }
): { min: number; max: number; step: number } {
  // Rule A: Unit-Based Overrides
  if (unit === "%") {
    return { min: 0, max: 100, step: 1 };
  }

  // Rule B: Key-Based Overrides
  if (isFontWeightContext(key)) {
    return { min: 100, max: 900, step: 100 };
  }

  // Rule C: Negative Value Logic
  if (numericValue < 0) {
    const absValue = Math.abs(numericValue);
    return {
      min: numericValue * 4,
      max: absValue * 4,
      step: baseConfig.step,
    };
  }

  // Rule D: Standard Relative Calculation (Default)
  let min = numericValue / 2;
  let max = numericValue * 3;

  // Minimum Range Check: Ensure the range is useful
  const rangeSize = max - min;
  const minRangeThreshold = unit === "px" ? 20 : unit === "%" ? 20 : 1;

  if (rangeSize < minRangeThreshold) {
    // Expand to sensible default
    if (unit === "px") {
      min = 0;
      max = 50;
    } else if (unit === "%") {
      min = 0;
      max = 100;
    } else if (unit === "rem" || unit === "em") {
      min = 0;
      max = 5;
    } else {
      min = 0;
      max = 10;
    }
  }

  // Calculate dynamic step based on the max value
  const dynamicStep = calculateDynamicStep(max, min);

  return { min, max, step: dynamicStep };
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
export function humanizeKey(key: string): string {
  if (!key) return "";

  const result = key
    // Add a space before uppercase letters (for camelCase)
    .replace(/([A-Z])/g, " $1")
    // Replace underscores with spaces (for snake_case)
    .replace(/_/g, " ");

  // Capitalize the first letter and trim whitespace
  return (result.charAt(0).toUpperCase() + result.slice(1)).trim();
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

/**
 * Unit conversion ratios (approximate, relative to px)
 * These are rough estimates for common screen DPI (96)
 */
const UNIT_CONVERSION_TO_PX: Record<string, number> = {
  px: 1,
  pt: 1.333, // 1pt = 1.333px at 96 DPI
  rem: 16, // Assuming 16px root font size
  em: 16, // Assuming 16px parent font size
  "%": 0.16, // Rough estimate (depends on context)
  vh: 10, // Rough estimate (depends on viewport)
  vw: 10, // Rough estimate (depends on viewport)
  in: 96,
  cm: 37.8,
  mm: 3.78,
};

/**
 * Parse multi-value CSS properties (e.g., "4px 8px" or "4px 8px 4px 8px")
 * Returns array of parsed values
 */
export function parseMultiValue(valueStr: string): ParsedUnitValue[] | null {
  const parts = valueStr.trim().split(/\s+/);

  // Only handle 2 or 4 value patterns (common in CSS)
  if (parts.length !== 2 && parts.length !== 4) {
    return null;
  }

  const parsed = parts.map((part) => parseUnitValue(part));

  // If any part fails to parse, return null
  if (parsed.some((p) => p === null)) {
    return null;
  }

  return parsed as ParsedUnitValue[];
}

/**
 * Format multi-value back to CSS string
 */
export function formatMultiValue(values: ParsedUnitValue[]): string {
  return values.map((v) => formatUnitValue(v)).join(" ");
}

/**
 * Get labels for multi-value controls based on count
 */
export function getMultiValueLabels(count: number): string[] {
  if (count === 2) {
    return ["Vertical", "Horizontal"];
  } else if (count === 4) {
    return ["Top", "Right", "Bottom", "Left"];
  }
  return Array(count).fill("Value");
}

/**
 * Format a number for display with consistent decimal places
 * @param value The number to format
 * @param decimals Number of decimal places (default: 2)
 * @returns Formatted string representation
 */
export function formatValueForDisplay(
  value: number,
  decimals: number = 2
): string {
  return parseFloat(value.toFixed(decimals)).toString();
}

/**
 * Calculate dynamic step value based on the max value range
 * @param max The maximum value of the range
 * @param min The minimum value of the range (optional, default 0)
 * @returns Calculated step value
 *
 * Strategy:
 * - max <= 10: step = 0.1
 * - max <= 100: step = 1
 * - max > 100: step = 10
 */
export function calculateDynamicStep(max: number, min: number = 0): number {
  // Handle edge cases
  if (max === undefined || max === null || isNaN(max)) {
    return 1; // Default step for invalid max
  }

  // Apply the step calculation strategy
  if (max <= 10) {
    return 0.1;
  } else if (max <= 100) {
    return 1;
  } else {
    return 10;
  }
}
