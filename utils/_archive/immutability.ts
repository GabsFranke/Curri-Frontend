import { produce } from "immer";

/**
 * Type for deep paths in nested objects
 */
export type Path = (string | number)[];

/**
 * Mutable path update helper (for use within immer producers)
 * @param target - The object to modify (draft)
 * @param path - Array of keys to navigate
 * @param value - Value to set at the path
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function setAtPathMutable(target: any, path: Path, value: any): void {
  let ctx = target;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (ctx[key] == null || typeof ctx[key] !== "object") {
      ctx[key] = typeof path[i + 1] === "number" ? [] : {};
    }
    ctx = ctx[key];
  }
  ctx[path[path.length - 1]] = value;
}

/**
 * Immutable update at path using immer
 * @param base - The base object to update
 * @param path - Array of keys to navigate (e.g., ['colors', 'theme', 'primary'])
 * @param value - Value to set at the path
 * @returns New immutable object with the update applied
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function updateAtPath<T>(base: T, path: Path, value: any): T {
  return produce(base, (draft) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setAtPathMutable(draft as any, path, value);
  });
}

/**
 * Parse dot-separated path string to array
 * @param pathString - Dot-separated path (e.g., "colors.theme.primary")
 * @returns Array of path segments
 */
export function parsePathString(pathString: string): Path {
  return pathString.split(".");
}

/**
 * Structured clone with fallback for older browsers
 * @param value - Value to clone
 * @returns Deep copy of the value
 */
export function structuredCloneIfAvailable<T>(value: T): T {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  // Fallback for dev or non-performance critical paths
  return JSON.parse(JSON.stringify(value));
}

/**
 * Immutable merge of objects at a specific path
 * @param base - Base object
 * @param path - Path to merge at
 * @param updates - Updates to merge
 * @returns New object with merged updates
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mergeAtPath<T extends Record<string, any>>(
  base: T,
  path: Path,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updates: Partial<any>
): T {
  return produce(base, (draft) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let ctx = draft as any;
    for (const key of path) {
      if (ctx[key] == null || typeof ctx[key] !== "object") {
        ctx[key] = {};
      }
      ctx = ctx[key];
    }
    Object.assign(ctx, updates);
  });
}
