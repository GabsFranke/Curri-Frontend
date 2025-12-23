import { useState, useEffect, useCallback, useRef } from "react";
import logger from "@/lib/logger";

interface VisibilityState {
  isVisible: boolean;
  wasHidden: boolean;
  lastVisibleAt: Date | null;
  lastHiddenAt: Date | null;
  hiddenDuration: number | null; // Duration in ms the tab was hidden
}

/**
 * Hook to monitor document visibility (tab focus/blur)
 * Useful for detecting when user returns to the tab after being away
 */
export const useVisibilityChange = () => {
  const [state, setState] = useState<VisibilityState>({
    isVisible:
      typeof document !== "undefined"
        ? document.visibilityState === "visible"
        : true,
    wasHidden: false,
    lastVisibleAt: null,
    lastHiddenAt: null,
    hiddenDuration: null,
  });

  const hiddenAtRef = useRef<Date | null>(null);

  const handleVisibilityChange = useCallback(() => {
    const isNowVisible = document.visibilityState === "visible";

    if (isNowVisible) {
      // Tab became visible
      const hiddenDuration = hiddenAtRef.current
        ? Date.now() - hiddenAtRef.current.getTime()
        : null;

      logger.debug(
        `[useVisibilityChange] Tab became visible after ${hiddenDuration}ms`
      );

      setState((prev) => ({
        isVisible: true,
        wasHidden: prev.lastHiddenAt !== null,
        lastVisibleAt: new Date(),
        lastHiddenAt: prev.lastHiddenAt,
        hiddenDuration,
      }));
    } else {
      // Tab became hidden
      hiddenAtRef.current = new Date();
      logger.debug("[useVisibilityChange] Tab became hidden");

      setState((prev) => ({
        isVisible: false,
        wasHidden: true,
        lastVisibleAt: prev.lastVisibleAt,
        lastHiddenAt: new Date(),
        hiddenDuration: null,
      }));
    }
  }, []);

  useEffect(() => {
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [handleVisibilityChange]);

  // Helper to clear the wasHidden flag after handling return
  const clearWasHidden = useCallback(() => {
    setState((prev) => ({
      ...prev,
      wasHidden: false,
      hiddenDuration: null,
    }));
  }, []);

  return {
    ...state,
    clearWasHidden,
  };
};

export default useVisibilityChange;
