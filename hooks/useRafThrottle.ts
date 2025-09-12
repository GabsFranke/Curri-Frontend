import { useCallback, useRef, useEffect } from 'react';

/**
 * Hook for throttling function calls to once per animation frame
 * @param fn - Function to throttle
 * @returns Throttled function
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useRafThrottle<T extends (...args: any[]) => any>(fn: T): T {
  const fnRef = useRef(fn);
  const frameRef = useRef<number>(0);
  const argsRef = useRef<Parameters<T> | undefined>(undefined);

  // Keep function reference up to date
  fnRef.current = fn;

  const throttledFn = useCallback((...args: Parameters<T>) => {
    argsRef.current = args;
    
    if (frameRef.current) {
      return; // Already scheduled
    }

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      if (argsRef.current) {
        fnRef.current(...argsRef.current);
      }
    });
  }, []) as T;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
    };
  }, []);

  return throttledFn;
}
