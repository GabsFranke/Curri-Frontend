import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ThemeVariant } from "@/styles/theme";

interface SnackbarState {
  isOpen: boolean;
  message: string;
  severity: "success" | "error" | "warning" | "info";
  /** Changes with every `showSnackbar`, so a repeated message shows again with a fresh time. */
  id: number;
}

interface RecentlyUpdatedItem {
  sectionKey: string;
  itemId?: string; // Optional for section-level updates like aboutMe
  timestamp: number; // For tracking when the update occurred (not used for expiration)
  updateType: "highlight" | "metadata" | "field";
}

interface UiState {
  theme: ThemeVariant;
  setTheme: (theme: ThemeVariant) => void;
  openModalId: string | null;
  modalPayload: unknown;
  openModal: (modalId: string, payload?: unknown) => void;
  closeModal: () => void;
  selectedModelGroup: "fast" | "quality";
  setSelectedModelGroup: (group: "fast" | "quality") => void;
  sidebarCompact: boolean;
  toggleSidebarCompact: () => void;
  setSidebarCompact: (isCompact: boolean) => void;
  isChatDrawerOpen: boolean;
  setChatDrawerOpen: (isOpen: boolean) => void;
  snackbar: SnackbarState;
  showSnackbar: (message: string, severity?: SnackbarState["severity"]) => void;
  hideSnackbar: () => void;
  recentlyUpdatedItems: RecentlyUpdatedItem[];
  addRecentlyUpdatedItem: (
    item: Omit<RecentlyUpdatedItem, "timestamp">
  ) => void;
  clearRecentlyUpdatedItem: (sectionKey: string, itemId?: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "light",
      setTheme: (theme) => set({ theme }),
      openModalId: null,
      modalPayload: null,
      openModal: (modalId, payload) =>
        set({ openModalId: modalId, modalPayload: payload || null }),
      closeModal: () => set({ openModalId: null, modalPayload: null }),
      selectedModelGroup: "fast",
      setSelectedModelGroup: (group) => set({ selectedModelGroup: group }),
      sidebarCompact: false,
      toggleSidebarCompact: () =>
        set((state) => ({ sidebarCompact: !state.sidebarCompact })),
      setSidebarCompact: (isCompact) => set({ sidebarCompact: isCompact }),
      isChatDrawerOpen: false,
      setChatDrawerOpen: (isOpen) => set({ isChatDrawerOpen: isOpen }),
      snackbar: {
        isOpen: false,
        message: "",
        severity: "info",
        id: 0,
      },
      showSnackbar: (message, severity = "info") =>
        set((state) => ({ snackbar: { isOpen: true, message, severity, id: state.snackbar.id + 1 } })),
      hideSnackbar: () =>
        set((state) => ({
          snackbar: { ...state.snackbar, isOpen: false },
        })),
      recentlyUpdatedItems: [],
      addRecentlyUpdatedItem: (item) =>
        set((state) => {
          const newItem: RecentlyUpdatedItem = {
            ...item,
            timestamp: Date.now(),
          };
          // Remove any existing entry for the same item
          const filteredItems = state.recentlyUpdatedItems.filter(
            (existing) =>
              !(
                existing.sectionKey === item.sectionKey &&
                existing.itemId === item.itemId
              )
          );
          // Add the new item and keep only the last 50 items
          return {
            recentlyUpdatedItems: [...filteredItems, newItem].slice(-50),
          };
        }),
      clearRecentlyUpdatedItem: (sectionKey, itemId) =>
        set((state) => ({
          recentlyUpdatedItems: state.recentlyUpdatedItems.filter(
            (item) =>
              !(item.sectionKey === sectionKey && item.itemId === itemId)
          ),
        })),
    }),
    {
      name: "ui-storage",
      partialize: (state) => ({ theme: state.theme }),
    }
  )
);
// Selector function for checking if an item has pending changes
export const isItemRecentlyUpdated = (
  state: UiState,
  sectionKey: string,
  itemId?: string
): boolean => {
  return state.recentlyUpdatedItems.some(
    (item: RecentlyUpdatedItem) =>
      item.sectionKey === sectionKey && item.itemId === itemId
  );
};
