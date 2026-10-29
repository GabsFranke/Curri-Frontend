/**
 * What control each style variable gets, from its name, its path and its value.
 * The Design tab of the CV and template workspaces renders one control per
 * variable from this.
 */

import { AVAILABLE_FONTS } from "@/config/fonts";

// Control types the Design tab renders
export type StyleControlType =
  | "SLIDER_UNIT" // A number with a unit ("16px", "15mm"): a slider and a number field, keeping the unit
  | "COLOR" // A colour (#hex, rgb(), hsl(), named colours)
  | "FONT_SELECT" // A font family
  | "TEXT" // Anything else
  | "NUMBER" // A plain number (a line height): a slider and a number field
  | "BOOLEAN" // true or false
  | "SELECT" // A CSS keyword out of a known set (text-transform, text-align and the like)
  | "WEIGHT" // A font weight: one of the named weights
  | "MULTI_VALUE"; // Two or four lengths ("4px 8px"): a slider for each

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

  // For SLIDER_UNIT and NUMBER controls: the slider's range, and the unit the value keeps ("" for none)
  supportedUnits?: readonly string[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;

  // For SELECT and WEIGHT controls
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
  HEX_COLOR: /^#([A-Fa-f0-9]{8}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{3,4})$/,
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
  fontSize: { supportedUnits: ["px", "rem", "em", "pt", "%"] as const },
  spacing: { supportedUnits: ["px", "rem", "em", "%"] as const },
  lineHeight: { supportedUnits: ["", "em"] as const },
  borderRadius: { supportedUnits: ["px", "rem", "em", "%"] as const },
  borderWidth: { supportedUnits: ["px", "rem", "em"] as const },
} as const;

/** The named font weights, by their number. */
export const FONT_WEIGHTS: SelectOption[] = [
  { value: "100", label: "Thin" },
  { value: "200", label: "Extra light" },
  { value: "300", label: "Light" },
  { value: "400", label: "Regular" },
  { value: "500", label: "Medium" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
  { value: "800", label: "Extra bold" },
  { value: "900", label: "Black" },
];

/** Weight keywords and the number each stands for. */
const WEIGHT_KEYWORDS: Record<string, string> = { normal: "400", bold: "700" };

/** A font weight as one of FONT_WEIGHTS' values ("700"), or null when it is not one. */
export function weightValue(value: unknown): string | null {
  const text = String(value).trim().toLowerCase();
  const number = WEIGHT_KEYWORDS[text] ?? text;
  return FONT_WEIGHTS.some((weight) => weight.value === number) ? number : null;
}

/**
 * CSS keywords a variable can take, by the property its name suggests. A
 * value found in one set only needs no hint ("uppercase", "italic").
 */
const KEYWORD_SETS: { hint: RegExp; values: string[] }[] = [
  { hint: /transform|case/i, values: ["none", "uppercase", "lowercase", "capitalize"] },
  { hint: /text.?align|alignment/i, values: ["left", "center", "right", "justify"] },
  { hint: /font.?style|italic/i, values: ["normal", "italic", "oblique"] },
  { hint: /decoration|underline/i, values: ["none", "underline", "line-through", "overline"] },
  { hint: /border.?style|line.?style|rule.?style|divider.?style/i, values: ["solid", "dashed", "dotted", "double", "none"] },
  { hint: /variant|caps/i, values: ["normal", "small-caps"] },
];

/** The options of a keyword variable, or null when its value is no keyword it can tell. */
function keywordOptions(key: string, value: string, fullPath?: string): SelectOption[] | null {
  const context = `${fullPath ?? ""} ${key}`;
  const current = value.toLowerCase();
  const sets = KEYWORD_SETS.filter((set) => set.values.includes(current));
  // "center" for a flex alignment is not a text alignment.
  const unhinted = sets.length === 1 && !/items|content|self|flex/i.test(context) ? sets[0] : undefined;
  const set = sets.find((candidate) => candidate.hint.test(context)) ?? unhinted;
  return set ? set.values.map((keyword) => ({ value: keyword, label: humanizeKey(keyword.replace(/-/g, " ")) })) : null;
}

/**
 * Main function to analyze a key-value pair and return appropriate control configuration.
 * Pass the variable's full path: it tells a font size or a weight by its group
 * ("typography.font_size.body"). Give it the template's own value, so a
 * slider's range stays put while the value moves.
 */
export function getControlType(
  key: string,
  value: string | number | boolean,
  fullPath?: string
): StyleControlConfig {
  // Handle boolean values
  if (typeof value === "boolean") {
    return {
      type: "BOOLEAN",
      label: humanizeKey(key),
    };
  }

  // Handle non-string values
  if (typeof value !== "string") {
    if (typeof value === "number") {
      if (isFontWeightContext(key, fullPath) && weightValue(value)) {
        return { type: "WEIGHT", label: humanizeKey(key), options: FONT_WEIGHTS };
      }
      return {
        type: "NUMBER",
        label: humanizeKey(key),
        unit: "",
        ...calculateDynamicRange(value, "", key, fullPath),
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
  if (isFontFamilyKey(key) || isFontFamilyKey(fullPath ?? "") || PATTERNS.FONT_FAMILY.test(stringValue)) {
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

  // Font weights, as numbers or keywords
  if (isFontWeightContext(key, fullPath) && weightValue(stringValue)) {
    return { type: "WEIGHT", label: humanizeKey(key), options: FONT_WEIGHTS };
  }

  // Keywords out of a known set
  const keywords = keywordOptions(key, stringValue, fullPath);
  if (keywords) {
    return { type: "SELECT", label: humanizeKey(key), options: keywords };
  }

  // Two or four lengths (e.g., "4px 8px")
  if (parseMultiValue(stringValue)) {
    return {
      type: "MULTI_VALUE",
      label: humanizeKey(key),
    };
  }

  // Check for unit values (size, spacing, etc.)
  const parsedValue = parseUnitValue(stringValue);
  if (parsedValue) {
    return {
      type: "SLIDER_UNIT",
      supportedUnits: getUnitConfigForKey(`${fullPath ?? ""} ${key}`).supportedUnits,
      unit: parsedValue.unit,
      label: humanizeKey(key),
      ...calculateDynamicRange(parsedValue.value, parsedValue.unit, key, fullPath),
    };
  }

  // Plain numbers (a line height written as a string)
  if (PATTERNS.NUMBER.test(stringValue)) {
    return {
      type: "NUMBER",
      label: humanizeKey(key),
      unit: "",
      ...calculateDynamicRange(parseFloat(stringValue), "", key, fullPath),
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

/** What a length measures, from its name and path: it sets the slider's range. */
type LengthKind = "fontSize" | "lineHeight" | "letterSpacing" | "borderWidth" | "borderRadius" | "spacing";

function lengthKind(key: string, fullPath?: string): LengthKind {
  const context = `${fullPath ?? ""} ${key}`.toLowerCase();
  if (/font.?size/.test(context)) return "fontSize";
  if (/line.?(height|spacing)/.test(context)) return "lineHeight";
  if (/letter.?spacing|tracking/.test(context)) return "letterSpacing";
  if (/border.?width|rule.?width|stroke/.test(context)) return "borderWidth";
  if (/radius/.test(context)) return "borderRadius";
  return "spacing";
}

/** The step of a length slider by unit. */
const UNIT_STEP: Record<string, number> = {
  px: 1,
  pt: 0.5,
  pc: 0.1,
  mm: 0.5,
  cm: 0.05,
  in: 0.02,
  em: 0.05,
  rem: 0.05,
  ex: 0.1,
  ch: 0.1,
  "%": 1,
  vh: 1,
  vw: 1,
  vmin: 1,
  vmax: 1,
};

/** The least a spacing slider reaches up to, by unit. */
const SPACING_MAX: Record<string, number> = { px: 48, pt: 36, pc: 3, mm: 30, cm: 3, in: 1.2, em: 4, rem: 4, ex: 8, ch: 8 };

/** The range of a font size slider, by unit. */
const FONT_SIZE_RANGE: Record<string, [number, number]> = {
  pt: [6, 48],
  px: [8, 64],
  pc: [0.5, 4],
  mm: [2, 17],
  em: [0.5, 4],
  rem: [0.5, 4],
  "%": [50, 400],
};

/** A round number at or above `value` (48 becomes 50, 2750 becomes 3000). */
function niceCeil(value: number): number {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  return (Math.ceil((value / power) * 2) / 2) * power;
}

/**
 * The slider's range for a number, from its unit and what it measures: from
 * 0 (or a sensible least font size) up to well past the value, so a 0mm
 * margin still gets a slider.
 */
function calculateDynamicRange(
  numericValue: number,
  unit: string,
  key: string,
  fullPath?: string
): { min: number; max: number; step: number } {
  const kind = lengthKind(key, fullPath);

  if (kind === "lineHeight" && (unit === "" || unit === "em")) {
    return { min: Math.min(0.8, numericValue), max: Math.max(3, niceCeil(numericValue * 1.5)), step: 0.05 };
  }

  if (kind === "letterSpacing") {
    const relative = unit === "em" || unit === "rem";
    const span = relative ? 0.5 : unit === "pt" ? 4.5 : 6;
    return {
      min: Math.min(-span / 3, numericValue),
      max: Math.max(span, niceCeil(numericValue * 2)),
      step: relative ? 0.005 : 0.1,
    };
  }

  if (unit === "%" && kind !== "fontSize") {
    return { min: Math.min(0, numericValue), max: Math.max(100, niceCeil(numericValue)), step: 1 };
  }

  // A plain number that is not a line height (an opacity, a count)
  if (unit === "") {
    if (numericValue >= 0 && numericValue <= 1 && /opacity|alpha/i.test(`${fullPath ?? ""} ${key}`)) {
      return { min: 0, max: 1, step: 0.01 };
    }
    const max = niceCeil(Math.max(10, Math.abs(numericValue) * 3));
    const step = Number.isInteger(numericValue) && max > 10 ? 1 : calculateDynamicStep(max);
    return { min: numericValue < 0 ? -max : 0, max, step };
  }

  // Negative lengths (a pull-up margin) range as far either way
  if (numericValue < 0) {
    const max = niceCeil(Math.abs(numericValue) * 4);
    return { min: -max, max, step: UNIT_STEP[unit] ?? calculateDynamicStep(max) };
  }

  const spacingMax = SPACING_MAX[unit] ?? 10;
  const [min, floor] =
    kind === "fontSize"
      ? (FONT_SIZE_RANGE[unit] ?? [0, spacingMax])
      : kind === "borderWidth"
        ? [0, spacingMax / 6]
        : kind === "borderRadius"
          ? [0, spacingMax / 2]
          : [0, spacingMax];
  const max = Math.max(floor, niceCeil(numericValue * 2.5));
  let step = UNIT_STEP[unit] ?? calculateDynamicStep(max);
  if ((max - min) / step > 500) step = calculateDynamicStep(max);
  return { min: Math.min(min, numericValue), max, step };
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
function getUnitConfigForKey(key: string): { supportedUnits: readonly string[] } {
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
export function calculateDynamicStep(max: number): number {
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
