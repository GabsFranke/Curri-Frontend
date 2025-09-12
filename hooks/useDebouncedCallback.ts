import { useCallback, useRef, useEffect } from 'react';

/**
 * Hook for creating a debounced callback with flush functionality
 * @param fn - Function to debounce
 * @param delay - Delay in milliseconds
 * @returns Debounced callback with flush method
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useDebouncedCallback<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): T & { flush: () => void } {
  const fnRef = useRef(fn);
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const lastArgsRef = useRef<Parameters<T> | undefined>(undefined);

  // Keep function reference up to date
  fnRef.current = fn;

  const callback = useCallback(
    (...args: Parameters<T>) => {
      lastArgsRef.current = args;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        fnRef.current(...args);
        timeoutRef.current = undefined;
      }, delay);
    },
    [delay]
  ) as T;

  const flush = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = undefined;
      if (lastArgsRef.current) {
        fnRef.current(...lastArgsRef.current);
      }
    }
  }, []);

  // Add flush method to callback
  (callback as T & { flush: () => void }).flush = flush;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return callback as T & { flush: () => void };
}
