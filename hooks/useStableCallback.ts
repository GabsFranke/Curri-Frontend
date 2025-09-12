import { useCallback, useRef } from 'react';

/**
 * Hook for creating a stable callback reference that doesn't change between renders
 * @param fn - Function to stabilize
 * @returns Stable callback reference
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useStableCallback<T extends (...args: any[]) => any>(fn: T): T {
  const ref = useRef(fn);
  ref.current = fn;

  return useCallback((...args: Parameters<T>) => {
    return ref.current(...args);
  }, []) as T;
}
