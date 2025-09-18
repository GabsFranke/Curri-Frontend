import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";

interface TemplateViewStoreState {
  activeTemplateId: string | null;
  isDeletingTemplate: boolean;
  setActiveTemplateId: (templateId: string | null) => void;
  setIsDeletingTemplate: (isDeleting: boolean) => void;
}

export const useTemplateViewStore = create<TemplateViewStoreState>()(
  persist(
    immer((set) => ({
      activeTemplateId: null,
      isDeletingTemplate: false,
      setActiveTemplateId: (templateId) =>
        set((state) => {
          state.activeTemplateId = templateId;
        }),
      setIsDeletingTemplate: (isDeleting) =>
        set((state) => {
          state.isDeletingTemplate = isDeleting;
        }),
    })),
    {
      name: "template-view-storage",
      // Don't persist the deletion state as it's only relevant for the current session
      partialize: (state) => ({
        activeTemplateId: state.activeTemplateId,
      }),
    }
  )
);
