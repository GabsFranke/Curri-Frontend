/**
 * Validates that required fields in the data object are not empty.
 * @template T The type of the data object to validate
 * @param data The data object to validate
 * @param rules A record mapping field names to whether they are required (true) or not (false)
 * @throws Error with descriptive message if any required field is empty
 */
export function validateRequired<T extends Record<string, any>>(
  data: T,
  rules: Record<keyof T, boolean>
): void {
  const missingFields: string[] = [];

  for (const [field, isRequired] of Object.entries(rules) as [keyof T, boolean][]) {
    if (isRequired) {
      const value = data[field];
      
      // Check if the field is missing, null, undefined, or empty string
      if (value === null || value === undefined || value === '') {
        missingFields.push(String(field));
      }
    }
  }

  if (missingFields.length > 0) {
    const fieldList = missingFields.join(', ');
    throw new Error(
      `Validation failed: The following required fields are missing or empty: ${fieldList}`
    );
  }
}

/**
 * Utility function to check if a value is considered "empty" for validation purposes.
 * @param value The value to check
 * @returns true if the value is considered empty (null, undefined, or empty string)
 */
export function isEmpty(value: any): boolean {
  return value === null || value === undefined || value === '';
}
