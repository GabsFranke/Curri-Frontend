import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ActiveTaskState {
  currentCvId: string | null;
  currentTemplateId: string | null;
  jobTitleContext: string | null;
  setCurrentCvId: (cvId: string | null) => void;
  setCurrentTemplateId: (templateId: string | null) => void;
  setJobTitleContext: (title: string | null) => void;
  startNewTask: (agentType: string, context: Record<string, unknown>) => void;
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
      startNewTask: (agentType, context) => {
        // This is a placeholder for a more complex implementation
        // that would likely involve API calls and more robust state management.
        console.log(`Starting new task with agent ${agentType}`, context);
        set({
          jobTitleContext: (context.jobTitle as string) || null,
          currentTemplateId: (context.templateId as string) || null,
        });
      },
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
