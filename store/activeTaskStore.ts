import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ActiveTaskState {
  currentCvId: string | null;
  currentTemplateId: string | null;
  jobTitleContext: string | null;
  setCurrentCvId: (cvId: string | null) => void;
  setCurrentTemplateId: (templateId: string | null) => void;
  setJobTitleContext: (title: string | null) => void;
  clearActiveTask: () => void;
}

export const useActiveTaskStore = create<ActiveTaskState>()(
  persist(
    (set) => ({
      currentCvId: null,
      currentTemplateId: null,
      jobTitleContext: null,
      setCurrentCvId: (cvId) => set({ currentCvId: cvId }),
      setCurrentTemplateId: (templateId) =>
        set({ currentTemplateId: templateId }),
      setJobTitleContext: (title) => set({ jobTitleContext: title }),
      clearActiveTask: () =>
        set({
          currentCvId: null,
          currentTemplateId: null,
          jobTitleContext: null,
        }),
    }),
    {
      name: "active-task-storage",
    }
  )
);
