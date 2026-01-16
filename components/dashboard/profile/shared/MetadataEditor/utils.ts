// Utility functions for manipulating nested objects

/**
 * Retrieves a value from a nested object based on a path array.
 * @param obj The object to traverse.
 * @param path An array of keys representing the path to the desired value.
 * @returns The value at the specified path, or undefined if the path is invalid.
 */
export const getNestedValue = (
  obj: unknown,
  path: (string | number)[]
): unknown => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let current: any = obj;
  for (const key of path) {
    if (
      current &&
      typeof current === "object" &&
      current !== null &&
      key in current
    ) {
      current = current[key];
    } else {
      return undefined;
    }
  }
  return current;
};

/**
 * Sets a value in a nested object based on a path array.
 * If the path is empty, the function does nothing.
 * @param obj The object to modify.
 * @param path An array of keys representing the path to the value to be set.
 * @param value The value to set at the specified path.
 */
export const setNestedValue = (
  obj: Record<string | number, unknown> | unknown[],
  path: (string | number)[],
  value: unknown
): void => {
  if (path.length === 0) {
    return;
  }

  const lastKey = path[path.length - 1];
  const parentPath = path.slice(0, -1);

  // Navigate to the parent object
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let currentParent: any = obj;
  for (const key of parentPath) {
    if (
      currentParent &&
      typeof currentParent === "object" &&
      !(key in currentParent)
    ) {
      currentParent[key] = {}; // Create a new object if the key doesn't exist
    }
    // Ensure currentParent is an object or array before trying to access property
    if (
      currentParent &&
      (typeof currentParent === "object" || Array.isArray(currentParent))
    ) {
      currentParent = currentParent[key];
    } else {
      // Path is invalid, cannot traverse further
      return;
    }
  }

  // Set the value at the final key
  if (
    currentParent &&
    (typeof currentParent === "object" || Array.isArray(currentParent))
  ) {
    currentParent[lastKey] = value;
  }
};
