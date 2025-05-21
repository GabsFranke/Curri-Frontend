import { create } from "zustand";

interface UiState {
  // TODO: Define UI state properties (e.g., theme, modal status)
  theme: "light" | "dark";
  toggleTheme: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  theme: "light",
  toggleTheme: () =>
    set((state) => ({ theme: state.theme === "light" ? "dark" : "light" })),
  // TODO: Add other UI actions/state
}));
