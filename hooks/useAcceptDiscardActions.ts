import { useCallback } from "react";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";

export interface UseAcceptDiscardActionsProps {
  sectionKey: string;
  onSuccess?: (message: string) => void;
  onError?: (message: string) => void;
}

export interface AcceptDiscardActions {
  handleAccept: <T extends unknown[]>(id: string, acceptFn: (id: string, ...args: T) => Promise<void>, ...args: T) => Promise<void>;
  handleDiscard: <T extends unknown[]>(id: string, discardFn: (id: string, ...args: T) => Promise<void>, ...args: T) => Promise<void>;
}

/**
 * Custom hook for handling accept/discard actions with consistent error handling and UI feedback
 * 
 * This hook consolidates the common pattern of:
 * 1. Calling an accept/discard function
 * 2. Clearing the recently updated item flag
 * 3. Showing success/error feedback
 * 4. Proper error logging
 * 
 * @param sectionKey - The section key for clearing recently updated items
 * @param onSuccess - Callback for showing success messages (e.g., snackbar)
 * @param onError - Callback for showing error messages (e.g., snackbar)
 */
export function useAcceptDiscardActions({
  sectionKey,
  onSuccess,
  onError,
}: UseAcceptDiscardActionsProps): AcceptDiscardActions {
  const { clearRecentlyUpdatedItem } = useUiStore();

  const handleAccept = useCallback(
    async <T extends unknown[]>(id: string, acceptFn: (id: string, ...args: T) => Promise<void>, ...args: T) => {
      try {
        await acceptFn(id, ...args);
        clearRecentlyUpdatedItem(sectionKey, id);
        onSuccess?.("Changes accepted and saved successfully!");
      } catch (error) {
        logger.error(`Failed to accept ${sectionKey} changes:`, error);
        const errorMessage = `Failed to accept changes: ${
          error instanceof Error ? error.message : "Unknown error"
        }`;
        onError?.(errorMessage);
      }
    },
    [sectionKey, clearRecentlyUpdatedItem, onSuccess, onError]
  );

  const handleDiscard = useCallback(
    async <T extends unknown[]>(id: string, discardFn: (id: string, ...args: T) => Promise<void>, ...args: T) => {
      try {
        await discardFn(id, ...args);
        clearRecentlyUpdatedItem(sectionKey, id);
        onSuccess?.("Changes reverted successfully!");
      } catch (error) {
        logger.error(`Failed to revert ${sectionKey} changes:`, error);
        const errorMessage = `Failed to revert changes: ${
          error instanceof Error ? error.message : "Unknown error"
        }`;
        onError?.(errorMessage);
      }
    },
    [sectionKey, clearRecentlyUpdatedItem, onSuccess, onError]
  );

  return {
    handleAccept,
    handleDiscard,
  };
}