import { useUiStore, isItemRecentlyUpdated } from "@/store/uiStore";

/**
 * Custom hook to check if an item has pending changes that need user action
 * @param sectionKey - The section key to check
 * @param itemId - Optional item ID for item-level checks
 * @returns boolean indicating if the item has pending changes
 */
export const useRecentlyUpdated = (sectionKey: string, itemId?: string): boolean => {
  return useUiStore((state) => isItemRecentlyUpdated(state, sectionKey, itemId));
};