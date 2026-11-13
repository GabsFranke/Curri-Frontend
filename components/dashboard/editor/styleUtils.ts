import { useCallback, useRef, useEffect } from "react";
import { StyleVariables } from "@/types/style.types";

/**
 * Utility hook for debounced style changes to prevent excessive API calls
 * Now supports both direct style updates and updater functions to prevent stale closures
 */
export const useDebouncedStyleChange = (
  callback: (styles: Partial<StyleVariables>) => void,
  delay: number = 300,
  currentStyles?: StyleVariables
) => {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const callbackRef = useRef(callback);
  const currentStylesRef = useRef(currentStyles);
  const pendingUpdatesRef = useRef<
    Array<{ path: string; value: string | number | boolean }>
  >([]);

  // Always keep the latest callback and styles without triggering re-renders
  callbackRef.current = callback;
  currentStylesRef.current = currentStyles;

  const debouncedCallback = useCallback(
    (styles: Partial<StyleVariables>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        callbackRef.current(styles);
      }, delay);
    },
    [delay] // Removed callback dependency - PERFORMANCE BOOST!
  );

  // New method for path-based updates that prevents stale closures
  const debouncedPathUpdate = useCallback(
    (path: string, value: string | number | boolean) => {
      // Add to pending updates
      pendingUpdatesRef.current.push({ path, value });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        // Process all pending updates at once
        // The last value written to each path, leaving out the ones that are
        // already in the styles (a drag that ends where it began changes nothing)
        const latest = new Map<string, string | number | boolean>();
        pendingUpdatesRef.current.forEach(({ path, value }) =>
          latest.set(path, value)
        );
        pendingUpdatesRef.current = [];
        const updates = [...latest]
          .filter(
            ([path, value]) =>
              path
                .split(".")
                .reduce<unknown>(
                  (node, key) =>
                    (node as Record<string, unknown> | null | undefined)?.[key],
                  currentStylesRef.current
                ) !== value
          )
          .map(([path, value]) => ({ path, value }));

        if (updates.length > 0) {
          // Start with a deep copy of current styles to preserve existing structure
          const partialUpdate = currentStylesRef.current
            ? JSON.parse(JSON.stringify(currentStylesRef.current))
            : {};

          updates.forEach(({ path, value }) => {
            const pathParts = path.split(".");
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            let current = partialUpdate as any;

            // Navigate to the parent object
            for (let i = 0; i < pathParts.length - 1; i++) {
              const key = pathParts[i];
              if (!current[key]) {
                current[key] = {};
              }
              current = current[key];
            }

            // Set the final value
            current[pathParts[pathParts.length - 1]] = value;
          });

          callbackRef.current(partialUpdate);
        }
      }, delay);
    },
    [delay]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Return both methods
  return {
    debouncedCallback,
    debouncedPathUpdate,
  };
};
