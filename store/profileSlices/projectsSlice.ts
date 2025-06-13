import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, ProjectItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Projects section of the profile store.
 */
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
  openProjectItemModal: (itemId?: string) => void;
  closeProjectItemModal: () => void;
}

const initialProjectsState: ProfileSectionState<ProjectItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],

  isLoading: false,
  error: null,
  isItemModalOpen: false,
  editingItemId: null,
};

export const createProjectsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  ProjectsSlice
> = (set, _get) => ({
  projects: initialProjectsState,
  loadProjects: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = [...persistedData];
        state.projects.persistedSnapshot = [...persistedData];
        state.projects.isLoading = false;
        state.projects.error = null;
      })
    ),
  addProjectItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = `temp-${Date.now()}`;
        const newOrder = state.projects.workingCopy.length;
        const newItem: ProjectItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          projectName: newItemData.projectName || "",
        };
        state.projects.workingCopy.push(newItem);
      })
    ),
  updateProjectItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.projects.workingCopy[itemIndex] = {
            ...state.projects.workingCopy[itemIndex],
            ...updatedFields,
          };
        }
      })
    ),
  deleteProjectItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = state.projects.workingCopy.filter(
          (item) => item.id !== itemId
        );
      })
    ),
  reorderProjectItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = reorderedItems.map(
          (item: ProjectItem, index) => ({
            ...item,
            display_order: index,
          })
        );
      })
    ),
  revertProjects: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = [...state.projects.persistedSnapshot];
      })
    ),
  markProjectsPersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.persistedSnapshot = [...newPersistedData];
        state.projects.workingCopy = [...newPersistedData];
        state.projects.isLoading = false;
      })
    ),
  applyProjectItemSuggestion: (itemId, suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.projects.workingCopy[itemIndex] = {
            ...state.projects.workingCopy[itemIndex],
            ...suggestionData,
          };
        }
      })
    ),
  applyProjectsSectionSuggestion: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = suggestions.map(
          (item: ProjectItem, index) => ({
            ...item,
            display_order: index,
          })
        );
      })
    ),
  setProjectsLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.isLoading = isLoading;
      })
    ),
  setProjectsError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.error = error;
        state.projects.isLoading = false;
      })
    ),
  openProjectItemModal: (itemId?: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.isItemModalOpen = true;
        state.projects.editingItemId = itemId || null;
      })
    ),
  closeProjectItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.isItemModalOpen = false;
        state.projects.editingItemId = null;
      })
    ),
});
