import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  ExperienceItem,
  ImportSuggestions,
  BulkUpdateExperiencePayload,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/lib/validation/schemas/experienceSchema";
import { v4 as uuidv4 } from "uuid";

/**
 * Defines the state and actions for the Experience section of the profile store.
 */
export interface ExperienceSlice {
  experience: ProfileSectionState<ExperienceItem[]>;
  loadExperience: (serverData: ExperienceItem[]) => void;
  addExperienceItemWorkingCopy: (
    newItemData: Omit<ExperienceItem, "id" | "display_order">
  ) => void;
  updateExperienceItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<ExperienceItem>
  ) => void;
  updateExperienceHighlight: (
    itemId: string,
    highlightIndex: number,
    newHighlight: string
  ) => void;
  addExperienceHighlight: (itemId: string, highlight: string) => void;
  removeExperienceHighlight: (itemId: string, highlightIndex: number) => void;
  addExperienceMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  updateExperienceMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  removeExperienceMetadataField: (itemId: string, field: string) => void;
  deleteExperienceItemWorkingCopy: (itemId: string) => void;
  reorderExperienceItemsWorkingCopy: (reorderedItems: ExperienceItem[]) => void;
  saveExperienceSuccess: (savedData: ExperienceItem[]) => void;
  saveExperienceChanges: (
    bulkUpdateExperience: (
      data: BulkUpdateExperiencePayload
    ) => Promise<ExperienceItem[]>
  ) => Promise<void>;
  discardExperienceChanges: () => void;
  applyExperienceImportSuggestions: (
    suggestions: ImportSuggestions<ExperienceItem>
  ) => void;
  acceptExperienceSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardExperienceSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  acceptExperienceItem: (
    itemId: string,
    bulkUpdateExperience: (
      data: BulkUpdateExperiencePayload
    ) => Promise<ExperienceItem[]>
  ) => Promise<void>;
  revertExperienceItem: (
    itemId: string,
    bulkUpdateExperience: (
      data: BulkUpdateExperiencePayload
    ) => Promise<ExperienceItem[]>
  ) => Promise<void>;
  setExperienceLoading: (isLoading: boolean) => void;
  setExperienceError: (error: string | null) => void;
  openExperienceItemModal: (itemId?: string) => void;
  closeExperienceItemModal: () => void;
}

const initialExperienceState: ProfileSectionState<ExperienceItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  persistedSuggestions: null, // DEPRECATED
  importSuggestions: { newItems: [], updatedItems: [] },
  isItemModalOpen: false,
  editingItemId: null,
  isLoading: false,
  error: null,
  isDirty: false,
  hasActiveSuggestions: false,
};

export const createExperienceSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  ExperienceSlice
> = (set, get) => ({
  experience: initialExperienceState,
  loadExperience: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.experience.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        // This prevents the initial data load from wiping out freshly imported suggestions.
        if (!state.experience.hasActiveSuggestions) {
          state.experience.workingCopy = [...serverData];
          state.experience.isDirty = false;
        }

        // If there ARE active suggestions, the workingCopy already holds them.
        // We leave it as is, ensuring the user can review and save them.

        state.experience.isLoading = false;
        state.experience.error = null;
      })
    ),
  addExperienceItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = uuidv4(); // Temporary UUID for client-side
        const newOrder = state.experience.workingCopy.length;
        const newItem: ExperienceItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          description: newItemData.description || "",
        };
        state.experience.workingCopy.push(newItem);
      })
    ),
  updateExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.experience.workingCopy[itemIndex] = {
            ...state.experience.workingCopy[itemIndex],
            ...updatedFields,
          };
          state.experience.isDirty = true;
        }
      })
    ),
  updateExperienceHighlight: (itemId, highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.experience.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights[highlightIndex] = newHighlight;
              state.experience.isDirty = true;
            }
          }
        }
      })
    ),
  addExperienceHighlight: (itemId, highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.experience.workingCopy[itemIndex];
          if (!item.highlights) {
            item.highlights = [];
          }
          if (Array.isArray(item.highlights)) {
            item.highlights.push(highlight);
            state.experience.isDirty = true;
          }
        }
      })
    ),
  removeExperienceHighlight: (itemId, highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.experience.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights.splice(highlightIndex, 1);
              state.experience.isDirty = true;
            }
          }
        }
      })
    ),
  addExperienceMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.experience.workingCopy[itemIndex];
          if (!item.metadata) {
            item.metadata = {};
          }
          if (typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.experience.isDirty = true;
          }
        }
      })
    ),
  updateExperienceMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.experience.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.experience.isDirty = true;
          }
        }
      })
    ),
  removeExperienceMetadataField: (itemId, field) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.experience.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            delete (item.metadata as Record<string, unknown>)[field];
            state.experience.isDirty = true;
          }
        }
      })
    ),
  deleteExperienceItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = state.experience.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.experience.isDirty = true;
      })
    ),
  reorderExperienceItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = reorderedItems.map((item, index) => ({
          ...item,
          display_order: index,
        }));
        state.experience.isDirty = true;
      })
    ),
  saveExperienceSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.persistedSnapshot = [...savedData];
        state.experience.workingCopy = [...savedData];
        state.experience.persistedSuggestions = null;
        state.experience.isDirty = false;
        state.experience.hasActiveSuggestions = false;
        state.experience.isLoading = false;
      })
    ),
  saveExperienceChanges: async (bulkUpdateExperience) => {
    const { experience } = get();
    let { workingCopy } = experience;
    const { persistedSnapshot, importSuggestions } = experience;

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
              display_order: state.experience.workingCopy.length,
            };
            state.experience.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.experience.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.experience.workingCopy[existingIndex] = updatedItem;
            } else {
              workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.experience.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.experience.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateExperienceItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map((item): CreateExperienceItemDto | null => {
          const { id: _id, ...rest } = item;
          const normalizedStartDate = normalizeDateForApi(rest.start_date);
          if (!normalizedStartDate) {
            return null;
          }
          return {
            job_title: rest.job_title,
            company_name: rest.company_name,
            start_date: normalizedStartDate,
            location: rest.location || null,
            end_date: normalizeDateForApi(rest.end_date) || null,
            description: rest.description || null,
            display_order: rest.display_order,
            highlights: rest.highlights || null,
            metadata: rest.metadata || null,
          };
        })
        .filter((item): item is CreateExperienceItemDto => item !== null);

      const itemsToUpdate: UpdateExperienceItemDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map(({ id, ...rest }) => ({
          // Destructure id to avoid duplication
          id,
          ...rest,
          start_date: normalizeDateForApi(rest.start_date),
          end_date: normalizeDateForApi(rest.end_date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const bulkUpdatePayload = {
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      };

      const savedData = await bulkUpdateExperience(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          state.experience.persistedSnapshot = [...savedData];
          state.experience.workingCopy = [...savedData];
          state.experience.importSuggestions = {
            newItems: [],
            updatedItems: [],
          };
          state.experience.isDirty = false;
          state.experience.hasActiveSuggestions = false;
          state.experience.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.experience.error = "Failed to save changes.";
          state.experience.isLoading = false;
        })
      );
    }
  },
  discardExperienceChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = [...state.experience.persistedSnapshot];
        state.experience.importSuggestions = { newItems: [], updatedItems: [] };
        state.experience.isDirty = false;
        state.experience.hasActiveSuggestions = false;
      })
    ),
  applyExperienceImportSuggestions: (suggestions) =>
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

        state.experience.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.experience.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.experience.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptExperienceSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.experience;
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
              // If for some reason it wasn't in the working copy, add it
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
            state.experience.hasActiveSuggestions = false;
            state.experience.isDirty = false;
          }
        }
      })
    ),

  discardExperienceSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.experience;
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
          state.experience.hasActiveSuggestions = false;
          state.experience.isDirty = false;
        } else {
          state.experience.hasActiveSuggestions = true;
        }
      })
    ),
  acceptExperienceItem: async (itemId: string, bulkUpdateExperience: (data: BulkUpdateExperiencePayload) => Promise<ExperienceItem[]>) => {
    const { experience } = get();
    const { workingCopy, persistedSnapshot } = experience;
    
    set(
      produce((state: ProfileStoreState) => {
        state.experience.isLoading = true;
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
      
      let bulkUpdatePayload: BulkUpdateExperiencePayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        const normalizedStartDate = normalizeDateForApi(rest.start_date);
        if (!normalizedStartDate) {
          throw new Error('Start date is required for experience items');
        }
        
        bulkUpdatePayload = {
          itemsToCreate: [{
            job_title: rest.job_title,
            company_name: rest.company_name,
            start_date: normalizedStartDate,
            location: rest.location || null,
            end_date: normalizeDateForApi(rest.end_date) || null,
            description: rest.description || null,
            display_order: rest.display_order,
            highlights: rest.highlights || null,
            metadata: rest.metadata || null,
          }],
          itemsToUpdate: [],
          itemIdsToDelete: [],
        };
      } else {
        // This is an updated item
        bulkUpdatePayload = {
          itemsToCreate: [],
          itemsToUpdate: [{
            id: itemToAccept.id,
            job_title: itemToAccept.job_title,
            company_name: itemToAccept.company_name,
            start_date: normalizeDateForApi(itemToAccept.start_date),
            location: itemToAccept.location || null,
            end_date: normalizeDateForApi(itemToAccept.end_date) || null,
            description: itemToAccept.description || null,
            display_order: itemToAccept.display_order,
            highlights: itemToAccept.highlights || null,
            metadata: itemToAccept.metadata || null,
          }],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdateExperience(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.experience.persistedSnapshot = [...savedData];
          state.experience.workingCopy = [...savedData];
          state.experience.isDirty = false;
          state.experience.isLoading = false;
          state.experience.error = null;
        })
      );
    } catch (error) {
      console.error("[Experience Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.experience.error = "Failed to accept changes.";
          state.experience.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertExperienceItem: async (itemId: string, bulkUpdateExperience: (data: BulkUpdateExperiencePayload) => Promise<ExperienceItem[]>) => {
    const { experience } = get();
    const { persistedSnapshot } = experience;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.experience.workingCopy = state.experience.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.experience.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.experience.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdateExperiencePayload = {
        itemsToCreate: [],
        itemsToUpdate: [{
          id: originalItem.id,
          job_title: originalItem.job_title,
          company_name: originalItem.company_name,
          start_date: normalizeDateForApi(originalItem.start_date),
          location: originalItem.location || null,
          end_date: normalizeDateForApi(originalItem.end_date) || null,
          description: originalItem.description || null,
          display_order: originalItem.display_order,
          highlights: originalItem.highlights || null,
          metadata: originalItem.metadata || null,
        }],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdateExperience(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.experience.persistedSnapshot = [...savedData];
          state.experience.workingCopy = [...savedData];
          state.experience.isDirty = false;
          state.experience.isLoading = false;
          state.experience.error = null;
        })
      );
    } catch (error) {
      console.error("[Experience Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.experience.error = "Failed to revert changes.";
          state.experience.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  setExperienceLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.isLoading = isLoading;
      })
    ),
  setExperienceError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.error = error;
        state.experience.isLoading = false;
      })
    ),
  // Modal control implementations
  openExperienceItemModal: (itemId?: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.isItemModalOpen = true;
        state.experience.editingItemId = itemId || null;
      })
    ),
  closeExperienceItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.isItemModalOpen = false;
        state.experience.editingItemId = null;
      })
    ),
});
