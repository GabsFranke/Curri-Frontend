import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False in the server render and while hydrating, true after. For output
 * that differs between the server and the browser (time zone, clock): render
 * the server's version until hydrated, so hydration matches, then the
 * browser's.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
