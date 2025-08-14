import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  ProjectItem,
  ImportSuggestions,
  BulkUpdateProjectsPayload,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import {
  CreateProjectItemDto,
  UpdateProjectItemDto,
} from "@/lib/validation/schemas/projectSchema";
import { v4 as uuidv4 } from "uuid";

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
  updateProjectsHighlight: (
    itemId: string,
    highlightIndex: number,
    newHighlight: string
  ) => void;
  addProjectsHighlight: (itemId: string, highlight: string) => void;
  removeProjectsHighlight: (itemId: string, highlightIndex: number) => void;
  addProjectsMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  updateProjectsMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  removeProjectsMetadataField: (itemId: string, field: string) => void;
  deleteProjectItemWorkingCopy: (itemId: string) => void;
  reorderProjectItemsWorkingCopy: (reorderedItems: ProjectItem[]) => void;
  saveProjectsSuccess: (savedData: ProjectItem[]) => void;
  saveProjectsChanges: (
    bulkUpdateProjects: (
      data: BulkUpdateProjectsPayload
    ) => Promise<ProjectItem[]>
  ) => Promise<void>;
  discardProjectsChanges: () => void;
  applyProjectsImportSuggestions: (
    suggestions: ImportSuggestions<ProjectItem>
  ) => void;
  acceptProjectSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardProjectSuggestion: (itemId: string, type: "new" | "updated") => void;
  acceptProjectItem: (
    itemId: string,
    bulkUpdateProjects: (
      data: BulkUpdateProjectsPayload
    ) => Promise<ProjectItem[]>
  ) => Promise<void>;
  revertProjectItem: (
    itemId: string,
    bulkUpdateProjects: (
      data: BulkUpdateProjectsPayload
    ) => Promise<ProjectItem[]>
  ) => Promise<void>;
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
        const newId = uuidv4(); // Temporary UUID for client-side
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
  updateProjectsHighlight: (itemId, highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.projects.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (
              highlightIndex >= 0 &&
              highlightIndex < item.highlights.length
            ) {
              item.highlights[highlightIndex] = newHighlight;
              state.projects.isDirty = true;
            }
          }
        }
      })
    ),
  addProjectsHighlight: (itemId, highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.projects.workingCopy[itemIndex];
          if (!item.highlights) {
            item.highlights = [];
          }
          if (Array.isArray(item.highlights)) {
            item.highlights.push(highlight);
            state.projects.isDirty = true;
          }
        }
      })
    ),
  removeProjectsHighlight: (itemId, highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.projects.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (
              highlightIndex >= 0 &&
              highlightIndex < item.highlights.length
            ) {
              item.highlights.splice(highlightIndex, 1);
              state.projects.isDirty = true;
            }
          }
        }
      })
    ),
  addProjectsMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.projects.workingCopy[itemIndex];
          if (!item.metadata) {
            item.metadata = {};
          }
          if (typeof item.metadata === "object" && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.projects.isDirty = true;
          }
        }
      })
    ),
  updateProjectsMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.projects.workingCopy[itemIndex];
          if (
            item.metadata &&
            typeof item.metadata === "object" &&
            item.metadata !== null
          ) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.projects.isDirty = true;
          }
        }
      })
    ),
  removeProjectsMetadataField: (itemId, field) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.projects.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.projects.workingCopy[itemIndex];
          if (
            item.metadata &&
            typeof item.metadata === "object" &&
            item.metadata !== null
          ) {
            delete (item.metadata as Record<string, unknown>)[field];
            state.projects.isDirty = true;
          }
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
  saveProjectsChanges: async (bulkUpdateProjects) => {
    const { projects } = get();
    let { workingCopy } = projects;
    const { persistedSnapshot, importSuggestions } = projects;

    // Auto-accept any remaining import suggestions before saving
    if (
      importSuggestions.newItems.length > 0 ||
      importSuggestions.updatedItems.length > 0
    ) {
      set(
        produce((state: ProfileStoreState) => {
          // Auto-accept new items
          importSuggestions.newItems.forEach((newItem) => {
            const itemWithId = {
              ...newItem,
              id: newItem.id || uuidv4(),
              display_order: state.projects.workingCopy.length,
            };
            state.projects.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.projects.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.projects.workingCopy[existingIndex] = updatedItem;
            } else {
              state.projects.workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.projects.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.projects.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateProjectItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map(({ id: _id, ...rest }) => rest); // Destructure id to omit it

      const itemsToUpdate: UpdateProjectItemDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({ ...item }));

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
          state.projects.importSuggestions = { newItems: [], updatedItems: [] };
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
        state.projects.importSuggestions = { newItems: [], updatedItems: [] };
        state.projects.isDirty = false;
        state.projects.hasActiveSuggestions = false;
      })
    ),
  applyProjectsImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        // Store suggestions for UI display (showing what was imported)
        // Don't auto-accept into working copy yet - wait for save or manual acceptance
        const newItemsWithIds = suggestions.newItems.map((item) => ({
          ...item,
          id: item.id || uuidv4(),
        }));

        const updatedItemsWithIds = suggestions.updatedItems.map((item) => ({
          ...item,
          id: item.id || uuidv4(),
        }));

        state.projects.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.projects.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.projects.isDirty = true; // Mark as dirty since we have pending suggestions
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
            // Ensure new items have IDs when moved to working copy
            const itemWithId = {
              ...itemToAccept,
              id: itemToAccept.id || uuidv4(),
              display_order: workingCopy.length,
            };
            workingCopy.push(itemWithId);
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

          // Auto-reset section-level controls when all suggestions handled
          if (
            importSuggestions.newItems.length === 0 &&
            importSuggestions.updatedItems.length === 0
          ) {
            state.projects.hasActiveSuggestions = false;
            state.projects.isDirty = false;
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

        // Auto-reset section-level controls when all suggestions handled
        if (
          importSuggestions.newItems.length === 0 &&
          importSuggestions.updatedItems.length === 0
        ) {
          state.projects.hasActiveSuggestions = false;
          state.projects.isDirty = false;
        } else {
          state.projects.hasActiveSuggestions = true;
        }
      })
    ),
  acceptProjectItem: async (itemId: string, bulkUpdateProjects: (data: BulkUpdateProjectsPayload) => Promise<ProjectItem[]>) => {
    const { projects } = get();
    const { workingCopy, persistedSnapshot } = projects;
    
    set(
      produce((state: ProfileStoreState) => {
        state.projects.isLoading = true;
      })
    );

    try {
      // Find the item in working copy
      const itemToAccept = workingCopy.find((item) => item.id === itemId);
      if (!itemToAccept) {
        throw new Error(`Item with id ${itemId} not found in working copy`);
      }

      // Check if this is a new item (doesn't exist in persisted snapshot) or an update
      const originalItem = persistedSnapshot.find((p) => p.id === itemId);
      
      let bulkUpdatePayload: BulkUpdateProjectsPayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        bulkUpdatePayload = {
          itemsToCreate: [rest],
          itemsToUpdate: [],
          itemIdsToDelete: [],
        };
      } else {
        // This is an updated item
        bulkUpdatePayload = {
          itemsToCreate: [],
          itemsToUpdate: [itemToAccept],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdateProjects(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.projects.persistedSnapshot = [...savedData];
          state.projects.workingCopy = [...savedData];
          state.projects.isDirty = false;
          state.projects.isLoading = false;
          state.projects.error = null;
        })
      );
    } catch (error) {
      console.error("[Projects Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.projects.error = "Failed to accept changes.";
          state.projects.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertProjectItem: async (itemId: string, bulkUpdateProjects: (data: BulkUpdateProjectsPayload) => Promise<ProjectItem[]>) => {
    const { projects } = get();
    const { persistedSnapshot } = projects;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.projects.workingCopy = state.projects.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.projects.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.projects.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdateProjectsPayload = {
        itemsToCreate: [],
        itemsToUpdate: [originalItem],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdateProjects(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.projects.persistedSnapshot = [...savedData];
          state.projects.workingCopy = [...savedData];
          state.projects.isDirty = false;
          state.projects.isLoading = false;
          state.projects.error = null;
        })
      );
    } catch (error) {
      console.error("[Projects Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.projects.error = "Failed to revert changes.";
          state.projects.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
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
