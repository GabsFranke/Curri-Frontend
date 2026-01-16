import { useState, useEffect, useCallback } from "react";
import { useCurrentSession } from "./useCurrentSession";

interface DismissalState {
  [sessionId: string]: {
    [severity: string]: boolean;
  };
}

export const useContextWarningState = (
  severity: "low" | "medium" | "high",
  showWarning: boolean
) => {
  const sessionId = useCurrentSession();
  const [dismissalState, setDismissalState] = useState<DismissalState>({});

  // Reset dismissal when severity increases
  useEffect(() => {
    if (!sessionId || !showWarning) return;

    setDismissalState((prev) => {
      const sessionState = prev[sessionId] || {};
      
      // If severity increased, clear lower severity dismissals
      if (severity === "high") {
        return {
          ...prev,
          [sessionId]: {
            ...sessionState,
            low: false,
            medium: false,
          },
        };
      } else if (severity === "medium") {
        return {
          ...prev,
          [sessionId]: {
            ...sessionState,
            low: false,
          },
        };
      }
      
      return prev;
    });
  }, [severity, sessionId, showWarning]);

  const isDismissed = useCallback(() => {
    if (!sessionId) return false;
    return dismissalState[sessionId]?.[severity] || false;
  }, [sessionId, severity, dismissalState]);

  const dismiss = useCallback(() => {
    if (!sessionId) return;
    
    setDismissalState((prev) => ({
      ...prev,
      [sessionId]: {
        ...(prev[sessionId] || {}),
        [severity]: true,
      },
    }));
  }, [sessionId, severity]);

  const shouldShow = showWarning && !isDismissed();

  return {
    shouldShow,
    dismiss,
  };
};
