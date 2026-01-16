/**
 * Field value formatters
 */

import { format, parseISO, isValid } from "date-fns";
import { FieldDefinition } from "@/types/profile-schema.types";

/**
 * Format a date value
 */
export function formatDate(value: unknown): string {
  if (!value) return "";

  try {
    const date = typeof value === "string" ? parseISO(value) : (value as Date);
    if (isValid(date)) {
      return format(date, "MMM d, yyyy");
    }
  } catch (error) {
    console.error("Error formatting date:", error);
  }

  return String(value);
}

/**
 * Format a date range value
 */
export function formatDateRange(value: unknown): string {
  if (!value || typeof value !== "object") return "";

  const dateRange = value as { start_date?: unknown; end_date?: unknown };
  const { start_date, end_date } = dateRange;

  if (!start_date) return "";

  try {
    const start = formatDate(start_date);
    const end = end_date ? formatDate(end_date) : "Present";
    return `${start} - ${end}`;
  } catch (error) {
    console.error("Error formatting date range:", error);
    return `${start_date} - ${end_date || "Present"}`;
  }
}

/**
 * Format field value for display based on field type
 */
export function formatFieldValue(
  field: FieldDefinition,
  value: unknown
): React.ReactNode {
  // Use custom format function if provided
  if (field.format) {
    try {
      return field.format(value);
    } catch (error) {
      console.error(`Error formatting field ${field.key}:`, error);
      return String(value);
    }
  }

  // Default formatting based on field type
  switch (field.type) {
    case "date":
      return formatDate(value);

    case "dateRange":
      return formatDateRange(value);

    case "boolean":
      return value ? "Yes" : "No";

    case "multiSelect":
      return Array.isArray(value) ? value.join(", ") : String(value);

    case "select":
      const option = field.options?.find((opt) => opt.value === value);
      return option?.label || String(value);

    case "number":
      return typeof value === "number" ? value.toLocaleString() : String(value);

    default:
      return String(value);
  }
}
