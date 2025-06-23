import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  ProjectItem,
  ImportSuggestions,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { bulkUpdateProjects } from "@/lib/apiClient";
import {
  CreateProjectItemDto,
  UpdateProjectItemDto,
} from "@/store/profileSlices/types";

/**
 * Defines the state and actions for the Projects section of the profile store.
 */
export interface ProjectsSlice {
  projects: ProfileSectionState<ProjectItem[]>;
  loadProjects: (serverData: ProjectItem[]) => void;
  addProjectItemWorkingCopy: (
    newItemData: Omit<ProjectItem, "id" | "display_order">
  ) => void;
  updateProjectItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<ProjectItem>
  ) => void;
  deleteProjectItemWorkingCopy: (itemId: string) => void;
  reorderProjectItemsWorkingCopy: (reorderedItems: ProjectItem[]) => void;
  saveProjectsSuccess: (savedData: ProjectItem[]) => void;
  saveProjectsChanges: () => Promise<void>;
  discardProjectsChanges: () => void;
  applyProjectsImportSuggestions: (
    suggestions: ImportSuggestions<ProjectItem>
  ) => void;
  acceptProjectSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardProjectSuggestion: (itemId: string, type: "new" | "updated") => void;
  setProjectsLoading: (isLoading: boolean) => void;
  setProjectsError: (error: string | null) => void;
  openProjectItemModal: (itemId?: string) => void;
  closeProjectItemModal: () => void;
}

const initialProjectsState: ProfileSectionState<ProjectItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  persistedSuggestions: null, // DEPRECATED
  importSuggestions: { newItems: [], updatedItems: [] },
  isLoading: false,
  error: null,
  isItemModalOpen: false,
  editingItemId: null,
  isDirty: false,
  hasActiveSuggestions: false,
};

export const createProjectsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  ProjectsSlice
> = (set, get) => ({
  projects: initialProjectsState,
  loadProjects: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.projects.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.projects.hasActiveSuggestions) {
          state.projects.workingCopy = [...serverData];
          state.projects.isDirty = false;
        }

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
          project_name: newItemData.project_name || "",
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
          state.projects.isDirty = true;
        }
      })
    ),
  deleteProjectItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = state.projects.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.projects.isDirty = true;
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
        state.projects.isDirty = true;
      })
    ),
  saveProjectsSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.persistedSnapshot = [...savedData];
        state.projects.workingCopy = [...savedData];
        state.projects.persistedSuggestions = null;
        state.projects.isDirty = false;
        state.projects.hasActiveSuggestions = false;
        state.projects.isLoading = false;
      })
    ),
  saveProjectsChanges: async () => {
    const { projects } = get();
    const { workingCopy, persistedSnapshot } = projects;

    set(
      produce((state: ProfileStoreState) => {
        state.projects.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateProjectItemDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => rest);

      const itemsToUpdate: UpdateProjectItemDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map(({ id, ...rest }) => ({ id, ...rest }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdateProjects({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.projects.persistedSnapshot = [...savedData];
          state.projects.workingCopy = [...savedData];
          state.projects.persistedSuggestions = null;
          state.projects.isDirty = false;
          state.projects.hasActiveSuggestions = false;
          state.projects.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.projects.error = "Failed to save changes.";
          state.projects.isLoading = false;
        })
      );
    }
  },
  discardProjectsChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.workingCopy = [...state.projects.persistedSnapshot];
        state.projects.persistedSuggestions = null;
        state.projects.isDirty = false;
        state.projects.hasActiveSuggestions = false;
      })
    ),
  applyProjectsImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.projects.importSuggestions = suggestions;
        state.projects.hasActiveSuggestions =
          suggestions.newItems.length > 0 ||
          suggestions.updatedItems.length > 0;
        state.projects.isDirty = state.projects.hasActiveSuggestions;
      })
    ),

  acceptProjectSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.projects;
        const suggestionList =
          type === "new"
            ? importSuggestions.newItems
            : importSuggestions.updatedItems;
        const itemToAccept = suggestionList.find((item) => item.id === itemId);

        if (itemToAccept) {
          if (type === "new") {
            workingCopy.push(itemToAccept);
          } else {
            const existingIndex = workingCopy.findIndex(
              (item) => item.id === itemToAccept.id
            );
            if (existingIndex !== -1) {
              workingCopy[existingIndex] = itemToAccept;
            } else {
              workingCopy.push(itemToAccept);
            }
          }

          if (type === "new") {
            importSuggestions.newItems = importSuggestions.newItems.filter(
              (item) => item.id !== itemId
            );
          } else {
            importSuggestions.updatedItems =
              importSuggestions.updatedItems.filter(
                (item) => item.id !== itemId
              );
          }
        }
      })
    ),

  discardProjectSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.projects;
        if (type === "new") {
          importSuggestions.newItems = importSuggestions.newItems.filter(
            (item) => item.id !== itemId
          );
        } else {
          importSuggestions.updatedItems =
            importSuggestions.updatedItems.filter((item) => item.id !== itemId);
        }
        state.projects.hasActiveSuggestions =
          importSuggestions.newItems.length > 0 ||
          importSuggestions.updatedItems.length > 0;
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
