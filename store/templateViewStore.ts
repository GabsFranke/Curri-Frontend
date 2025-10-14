import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

interface TemplateViewStoreState {
  isDeletingTemplate: boolean;
  setIsDeletingTemplate: (isDeleting: boolean) => void;
}

export const useTemplateViewStore = create<TemplateViewStoreState>()(
  immer((set) => ({
    isDeletingTemplate: false,
    setIsDeletingTemplate: (isDeleting) =>
      set((state) => {
        state.isDeletingTemplate = isDeleting;
      }),
  }))
);
