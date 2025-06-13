import { create } from "zustand";

interface UiState {
  theme: "light" | "dark";
  toggleTheme: () => void;
  openModalId: string | null;
  modalPayload: unknown;
  openModal: (modalId: string, payload?: unknown) => void;
  closeModal: () => void;
  selectedModelGroup: "fast" | "quality";
  setSelectedModelGroup: (group: "fast" | "quality") => void;
}

export const useUiStore = create<UiState>((set) => ({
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
}));
