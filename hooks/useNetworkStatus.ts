import { useState, useEffect, useCallback } from "react";
import logger from "@/lib/logger";

interface NetworkStatus {
  isOnline: boolean;
  wasOffline: boolean; // Track if we were recently offline (for reconnection logic)
  lastOnlineAt: Date | null;
  lastOfflineAt: Date | null;
}

/**
 * Hook to monitor network connectivity status
 * Provides real-time online/offline detection and history
 */
export const useNetworkStatus = () => {
  const [status, setStatus] = useState<NetworkStatus>({
    isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    wasOffline: false,
    lastOnlineAt: null,
    lastOfflineAt: null,
  });

  const handleOnline = useCallback(() => {
    logger.debug("[useNetworkStatus] Network connection restored");
    setStatus((prev) => ({
      isOnline: true,
      wasOffline: prev.lastOfflineAt !== null,
      lastOnlineAt: new Date(),
      lastOfflineAt: prev.lastOfflineAt,
    }));
  }, []);

  const handleOffline = useCallback(() => {
    logger.debug("[useNetworkStatus] Network connection lost");
    setStatus((prev) => ({
      isOnline: false,
      wasOffline: true,
      lastOnlineAt: prev.lastOnlineAt,
      lastOfflineAt: new Date(),
    }));
  }, []);

  useEffect(() => {
    // Set initial state
    setStatus((prev) => ({
      ...prev,
      isOnline: navigator.onLine,
    }));

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleOnline, handleOffline]);

  // Helper to clear the wasOffline flag after handling reconnection
  const clearWasOffline = useCallback(() => {
    setStatus((prev) => ({
      ...prev,
      wasOffline: false,
    }));
  }, []);

  return {
    ...status,
    clearWasOffline,
  };
};

/**
 * Utility function to wait for network to come back online
 * Returns a promise that resolves when navigator.onLine becomes true
 */
export const waitForOnline = (): Promise<void> => {
  return new Promise((resolve) => {
    if (navigator.onLine) {
      resolve();
      return;
    }

    const handleOnline = () => {
      window.removeEventListener("online", handleOnline);
      resolve();
    };

    window.addEventListener("online", handleOnline);
  });
};

export default useNetworkStatus;
