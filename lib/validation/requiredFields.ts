/**
 * Utility function to check if a value is considered "empty" for validation purposes.
 * @param value The value to check
 * @returns true if the value is considered empty (null, undefined, or empty string)
 */
export function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}
