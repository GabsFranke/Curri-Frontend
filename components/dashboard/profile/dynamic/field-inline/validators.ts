/**
 * Field validation utilities
 */

import { FieldDefinition } from "@/types/profile-schema.types";

/**
 * Validate a field value
 */
export function validateFieldValue(
  field: FieldDefinition,
  value: unknown
): string | null {
  // Required validation
  if (field.required) {
    if (value === null || value === undefined || value === "") {
      return `${field.label} is required`;
    }
  }

  // Custom validation rules
  if (field.validation) {
    for (const rule of field.validation) {
      if (rule.validator && !rule.validator(value)) {
        return rule.message;
      }
    }
  }

  return null;
}

/**
 * Check if a value is empty
 */
export function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string" && value.trim() === "") return true;
  if (Array.isArray(value) && value.length === 0) return true;
  if (typeof value === "object" && Object.keys(value).length === 0) return true;
  return false;
}

/**
 * Check if a string is a valid URL
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
