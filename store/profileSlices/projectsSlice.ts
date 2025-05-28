import { StateCreator } from "zustand";
import type { ProfileSectionState, ProjectItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Projects section
export interface ProjectsSlice {
  projects: ProfileSectionState<ProjectItem[]>;
  loadProjects: (persistedData: ProjectItem[]) => void;
  addProjectItemWorkingCopy: (
    newItemData: Omit<ProjectItem, "id" | "display_order">
  ) => void;
  updateProjectItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<ProjectItem>
  ) => void;
  deleteProjectItemWorkingCopy: (itemId: string) => void;
  reorderProjectItemsWorkingCopy: (reorderedItems: ProjectItem[]) => void;
  revertProjects: () => void;
  markProjectsPersisted: (newPersistedData: ProjectItem[]) => void;
  applyProjectItemSuggestion: (
    itemId: string,
    suggestionData: Partial<ProjectItem>
  ) => void;
  applyProjectsSectionSuggestion: (suggestions: ProjectItem[]) => void;
  setProjectsLoading: (isLoading: boolean) => void;
  setProjectsError: (error: string | null) => void;
}

const initialProjectsState: ProfileSectionState<ProjectItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  isDirty: false,
  isLoading: false,
  error: null,
};

export const createProjectsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  ProjectsSlice
> = (set, get) => ({
  projects: initialProjectsState,
  loadProjects: (persistedData) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],
        isDirty: false,
        isLoading: false,
        error: null,
      },
    })),
  addProjectItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`;
      const newOrder = state.projects.workingCopy.length;
      const newItem: ProjectItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        projectName: newItemData.projectName || "", // projectName is required
      };
      return {
        projects: {
          ...state.projects,
          workingCopy: [...state.projects.workingCopy, newItem],
          isDirty: true,
        },
      };
    }),
  updateProjectItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: state.projects.workingCopy.map((item: ProjectItem) =>
          item.id === itemId ? { ...item, ...updatedFields } : item
        ),
        isDirty: true,
      },
    })),
  deleteProjectItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: state.projects.workingCopy.filter(
          (item: ProjectItem) => item.id !== itemId
        ),
        isDirty: true,
      },
    })),
  reorderProjectItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: reorderedItems.map((item: ProjectItem, index) => ({
          ...item,
          display_order: index,
        })),
        isDirty: true,
      },
    })),
  revertProjects: () =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: [...state.projects.persistedSnapshot],
        isDirty: false,
      },
    })),
  markProjectsPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],
        isDirty: false,
        isLoading: false,
      },
    })),
  applyProjectItemSuggestion: (itemId, suggestionData) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: state.projects.workingCopy.map((item: ProjectItem) =>
          item.id === itemId ? { ...item, ...suggestionData } : item
        ),
        isDirty: true,
      },
    })),
  applyProjectsSectionSuggestion: (suggestions) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        workingCopy: suggestions.map((item: ProjectItem, index) => ({
          ...item,
          display_order: index,
        })),
        isDirty: true,
      },
    })),
  setProjectsLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        isLoading,
      },
    })),
  setProjectsError: (error) =>
    set((state: ProfileStoreState) => ({
      projects: {
        ...state.projects,
        error,
        isLoading: false,
      },
    })),
});
