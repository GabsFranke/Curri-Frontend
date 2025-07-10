import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SnackbarState {
  isOpen: boolean;
  message: string;
  severity: "success" | "error" | "warning" | "info";
}

interface UiState {
  theme: "light" | "dark";
  toggleTheme: () => void;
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
}

export const useUiStore = create<
  UiState,
  [["zustand/persist", { theme: "light" | "dark" }]]
>(
  persist(
    (set) => ({
      theme: "light",
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === "light" ? "dark" : "light" })),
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
      },
      showSnackbar: (message, severity = "info") =>
        set({ snackbar: { isOpen: true, message, severity } }),
      hideSnackbar: () =>
        set((state) => ({
          snackbar: { ...state.snackbar, isOpen: false },
        })),
    }),
    {
      name: "ui-storage",
      partialize: (state) => ({ theme: state.theme }),
    }
  )
);
