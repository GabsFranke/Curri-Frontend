import logger from "@/lib/logger";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ActiveTaskState {
  currentCvId: string | null;
  currentTemplateId: string | null;
  jobTitleContext: string | null;
  activeAgentId: string;
  setCurrentCvId: (cvId: string | null) => void;
  setCurrentTemplateId: (templateId: string | null) => void;
  setJobTitleContext: (title: string | null) => void;
  setActiveAgentId: (agentId: string) => void;
  startNewTask: (agentType: string, context: Record<string, unknown>) => void;
  clearActiveTask: () => void;
}

export const useActiveTaskStore = create<ActiveTaskState>()(
  persist(
    (set) => ({
      currentCvId: null,
      currentTemplateId: null,
      jobTitleContext: null,
      activeAgentId: "auto",
      setCurrentCvId: (cvId) => set({ currentCvId: cvId }),
      setCurrentTemplateId: (templateId) =>
        set({ currentTemplateId: templateId }),
      setJobTitleContext: (title) => set({ jobTitleContext: title }),
      setActiveAgentId: (agentId) => set({ activeAgentId: agentId }),
      startNewTask: (agentType, context) => {
        // This is a placeholder for a more complex implementation
        // that would likely involve API calls and more robust state management.
        logger.debug(`Starting new task with agent ${agentType}`, context);
        set({
          jobTitleContext: (context.jobTitle as string) || null,
          currentTemplateId: (context.templateId as string) || null,
          activeAgentId: agentType,
        });
      },
      clearActiveTask: () =>
        set({
          currentCvId: null,
          currentTemplateId: null,
          jobTitleContext: null,
          activeAgentId: "auto",
        }),
    }),
    {
      name: "active-task-storage",
    }
  )
);
