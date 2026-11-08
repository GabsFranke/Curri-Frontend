import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ModelGroup } from "@/lib/modelLevels";
import { ThemeVariant } from "@/styles/theme";
import {
  DEFAULT_THEME_VARIANT,
  UI_STORAGE_KEY,
} from "@/styles/themeInitScript";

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
  /** True once the user picked a theme (or one was saved before): only then is it persisted. */
  explicitTheme: boolean;
  setTheme: (theme: ThemeVariant) => void;
  openModalId: string | null;
  modalPayload: unknown;
  openModal: (modalId: string, payload?: unknown) => void;
  closeModal: () => void;
  selectedModelGroup: ModelGroup;
  setSelectedModelGroup: (group: ModelGroup) => void;
  /** Whether the chat panel is open on the current route. */
  isChatDrawerOpen: boolean;
  /** Opens or closes the chat, and remembers that choice for the current route. */
  setChatDrawerOpen: (isOpen: boolean) => void;
  /** The route the chat's open state is remembered under (set by the dashboard shell). */
  chatRouteKey: string | null;
  /** The user's open or closed choice per route, for this session only (never persisted). */
  chatOpenByRoute: Record<string, boolean>;
  /**
   * Enters a route: the chat takes the choice remembered for it, or `defaultOpen`.
   * A chat opened on purpose on the previous route stays open on a route with no choice yet.
   */
  setChatRoute: (routeKey: string, defaultOpen: boolean) => void;
  /** How many bulk action bars are on screen (a floating bar covers the page's bottom edge). */
  bulkBarCount: number;
  setBulkBarCount: (update: (count: number) => number) => void;
  snackbar: SnackbarState;
  showSnackbar: (message: string, severity?: SnackbarState["severity"]) => void;
  hideSnackbar: () => void;
  recentlyUpdatedItems: RecentlyUpdatedItem[];
  addRecentlyUpdatedItem: (
    item: Omit<RecentlyUpdatedItem, "timestamp">
  ) => void;
  clearRecentlyUpdatedItem: (sectionKey: string, itemId?: string) => void;
}

/** Whether a stored (serialized) UI state holds a theme. */
const hasSavedTheme = (value: string | null): boolean => {
  if (value === null) return false;
  try {
    return Boolean((JSON.parse(value) as { state?: { theme?: unknown } } | null)?.state?.theme);
  } catch {
    return false;
  }
};

/** The value this tab last read from or wrote to storage (null after a theme choice here). */
let lastSyncedValue: string | null = null;

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: DEFAULT_THEME_VARIANT,
      explicitTheme: false,
      setTheme: (theme) => {
        // A theme picked here must be written even if it equals what this tab last wrote.
        lastSyncedValue = null;
        set({ theme, explicitTheme: true });
      },
      openModalId: null,
      modalPayload: null,
      openModal: (modalId, payload) =>
        set({ openModalId: modalId, modalPayload: payload || null }),
      closeModal: () => set({ openModalId: null, modalPayload: null }),
      selectedModelGroup: "fast",
      setSelectedModelGroup: (group) => set({ selectedModelGroup: group }),
      isChatDrawerOpen: false,
      setChatDrawerOpen: (isOpen) =>
        set((state) => ({
          isChatDrawerOpen: isOpen,
          chatOpenByRoute:
            state.chatRouteKey === null
              ? state.chatOpenByRoute
              : { ...state.chatOpenByRoute, [state.chatRouteKey]: isOpen },
        })),
      chatRouteKey: null,
      chatOpenByRoute: {},
      setChatRoute: (routeKey, defaultOpen) =>
        set((state) => {
          const saved = state.chatOpenByRoute[routeKey];
          // Entering a new route with no choice of its own while the chat was
          // opened on purpose on the last one (by the user, or by Curri before
          // it navigated): keep it open, and remember that for this route.
          const keepOpen =
            saved === undefined &&
            state.chatRouteKey !== null &&
            state.chatRouteKey !== routeKey &&
            state.chatOpenByRoute[state.chatRouteKey] === true &&
            state.isChatDrawerOpen;
          if (keepOpen) {
            return {
              chatRouteKey: routeKey,
              isChatDrawerOpen: true,
              chatOpenByRoute: { ...state.chatOpenByRoute, [routeKey]: true },
            };
          }
          return { chatRouteKey: routeKey, isChatDrawerOpen: saved ?? defaultOpen };
        }),
      bulkBarCount: 0,
      setBulkBarCount: (update) => set((state) => ({ bulkBarCount: update(state.bulkBarCount) })),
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
      name: UI_STORAGE_KEY,
      // Only a theme the user chose is saved, so the default is never saved
      // implicitly and a later change of default reaches everyone who never chose.
      partialize: (state): { theme?: ThemeVariant } =>
        state.explicitTheme ? { theme: state.theme } : {},
      // A saved theme (including one saved before this rule) counts as chosen and stays as it is.
      merge: (persisted, current) => {
        const theme = (persisted as { theme?: ThemeVariant } | undefined)?.theme;
        return theme ? { ...current, theme, explicitTheme: true } : current;
      },
      // The stored theme changes the markup: ThemeRegistry rehydrates after
      // mount, so the first client render matches the server HTML.
      skipHydration: true,
      storage: createJSONStorage(() => ({
        // An unreadable value would make rehydrate throw and leave the store
        // unhydrated, so every later write would be skipped: drop it.
        getItem: (name) => {
          const value = localStorage.getItem(name);
          if (value === null) return null;
          try {
            JSON.parse(value);
            lastSyncedValue = value;
            return value;
          } catch {
            localStorage.removeItem(name);
            return null;
          }
        },
        // Until the stored theme loads, a write would replace it.
        setItem: (name, value) => {
          if (!useUiStore.persist.hasHydrated()) return;
          // Unchanged since this tab last synced: another tab may have saved
          // a newer theme since, which this write would overwrite.
          if (value === lastSyncedValue) return;
          // Another tab may have saved a theme after this one loaded: a
          // write without a theme would erase that choice.
          if (!hasSavedTheme(value) && hasSavedTheme(localStorage.getItem(name))) return;
          localStorage.setItem(name, value);
          lastSyncedValue = value;
        },
        removeItem: (name) => localStorage.removeItem(name),
      })),
    }
  )
);
/** Marks a bulk action bar as on screen while the calling component is mounted (or `active`), so the phone's + steps aside. */
export function useBulkBarPresence(active = true): void {
  useEffect(() => {
    if (!active) return;
    const { setBulkBarCount } = useUiStore.getState();
    setBulkBarCount((count) => count + 1);
    return () => setBulkBarCount((count) => count - 1);
  }, [active]);
}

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
