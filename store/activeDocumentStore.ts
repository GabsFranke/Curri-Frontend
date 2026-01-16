import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

interface ActiveDocument {
  id: string;
  type: "cv" | "template";
}

interface ActiveDocumentStoreState {
  activeDocument: ActiveDocument | null;
  setActiveDocument: (id: string, type: "cv" | "template") => void;
  clearActiveDocument: () => void;
}

export const useActiveDocumentStore = create<ActiveDocumentStoreState>()(
  immer((set) => ({
    activeDocument: null,
    setActiveDocument: (id, type) =>
      set((state) => {
        state.activeDocument = { id, type };
      }),
    clearActiveDocument: () =>
      set((state) => {
        state.activeDocument = null;
      }),
  }))
);
