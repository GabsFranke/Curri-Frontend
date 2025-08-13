import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  EducationItem,
  ImportSuggestions,
  BulkUpdateEducationPayload,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/lib/validation/schemas/educationSchema";
import { v4 as uuidv4 } from "uuid";

/**
 * Defines the state and actions for the Education section of the profile store.
 */
export interface EducationSlice {
  education: ProfileSectionState<EducationItem[]>;
  loadEducation: (serverData: EducationItem[]) => void;
  addEducationItemWorkingCopy: (
    newItemData: Omit<EducationItem, "id" | "display_order">
  ) => void;
  updateEducationItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<EducationItem>
  ) => void;
  updateEducationHighlight: (
    itemId: string,
    highlightIndex: number,
    newHighlight: string
  ) => void;
  addEducationHighlight: (itemId: string, highlight: string) => void;
  removeEducationHighlight: (itemId: string, highlightIndex: number) => void;
  addEducationMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  updateEducationMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  removeEducationMetadataField: (itemId: string, field: string) => void;
  deleteEducationItemWorkingCopy: (itemId: string) => void;
  reorderEducationItemsWorkingCopy: (reorderedItems: EducationItem[]) => void;
  saveEducationSuccess: (savedData: EducationItem[]) => void;
  saveEducationChanges: (
    bulkUpdateEducation: (
      data: BulkUpdateEducationPayload
    ) => Promise<EducationItem[]>
  ) => Promise<void>;
  discardEducationChanges: () => void;
  applyEducationImportSuggestions: (
    suggestions: ImportSuggestions<EducationItem>
  ) => void;
  acceptEducationSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardEducationSuggestion: (itemId: string, type: "new" | "updated") => void;
  acceptEducationItem: (
    itemId: string,
    bulkUpdateEducation: (
      data: BulkUpdateEducationPayload
    ) => Promise<EducationItem[]>
  ) => Promise<void>;
  revertEducationItem: (
    itemId: string,
    bulkUpdateEducation: (
      data: BulkUpdateEducationPayload
    ) => Promise<EducationItem[]>
  ) => Promise<void>;
  setEducationLoading: (isLoading: boolean) => void;
  setEducationError: (error: string | null) => void;
  openEducationItemModal: (itemId?: string) => void;
  closeEducationItemModal: () => void;
}

const initialEducationState: ProfileSectionState<EducationItem[]> = {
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

export const createEducationSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  EducationSlice
> = (set, get) => ({
  education: initialEducationState,
  loadEducation: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.education.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.education.hasActiveSuggestions) {
          state.education.workingCopy = [...serverData];
          state.education.isDirty = false;
        }

        state.education.isLoading = false;
        state.education.error = null;
      })
    ),
  addEducationItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = uuidv4(); // Temporary UUID for client-side
        const newOrder = state.education.workingCopy.length;
        const newItem: EducationItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          institution_name: newItemData.institution_name || "",
        };
        state.education.workingCopy.push(newItem);
      })
    ),
  updateEducationItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.education.workingCopy[itemIndex] = {
            ...state.education.workingCopy[itemIndex],
            ...updatedFields,
          };
          state.education.isDirty = true;
        }
      })
    ),
  updateEducationHighlight: (itemId, highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.education.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights[highlightIndex] = newHighlight;
              state.education.isDirty = true;
            }
          }
        }
      })
    ),
  addEducationHighlight: (itemId, highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.education.workingCopy[itemIndex];
          if (!item.highlights) {
            item.highlights = [];
          }
          if (Array.isArray(item.highlights)) {
            item.highlights.push(highlight);
            state.education.isDirty = true;
          }
        }
      })
    ),
  removeEducationHighlight: (itemId, highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.education.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights.splice(highlightIndex, 1);
              state.education.isDirty = true;
            }
          }
        }
      })
    ),
  addEducationMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.education.workingCopy[itemIndex];
          if (!item.metadata) {
            item.metadata = {};
          }
          if (typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.education.isDirty = true;
          }
        }
      })
    ),
  updateEducationMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.education.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.education.isDirty = true;
          }
        }
      })
    ),
  removeEducationMetadataField: (itemId, field) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.education.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            delete (item.metadata as Record<string, unknown>)[field];
            state.education.isDirty = true;
          }
        }
      })
    ),
  deleteEducationItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = state.education.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.education.isDirty = true;
      })
    ),
  reorderEducationItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = reorderedItems.map((item, index) => ({
          ...item,
          display_order: index,
        }));
        state.education.isDirty = true;
      })
    ),
  saveEducationSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.persistedSnapshot = [...savedData];
        state.education.workingCopy = [...savedData];
        state.education.persistedSuggestions = null;
        state.education.isDirty = false;
        state.education.hasActiveSuggestions = false;
        state.education.isLoading = false;
      })
    ),
  saveEducationChanges: async (bulkUpdateEducation) => {
    const { education } = get();
    let { workingCopy } = education;
    const { persistedSnapshot, importSuggestions } = education;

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
              display_order: state.education.workingCopy.length,
            };
            state.education.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.education.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.education.workingCopy[existingIndex] = updatedItem;
            } else {
              state.education.workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.education.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.education.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateEducationItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          const exists = persistedSnapshot.some((p) => p.id === item.id);
          return !exists;
        })
        .map(({ id: _id, ...rest }) => ({
          // Destructure id to omit it
          ...rest,
          start_date: normalizeDateForApi(rest.start_date),
          end_date: normalizeDateForApi(rest.end_date),
        }));

      const itemsToUpdate: UpdateEducationItemDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({
          ...item,
          start_date: normalizeDateForApi(item.start_date),
          end_date: normalizeDateForApi(item.end_date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const bulkUpdatePayload = {
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      };

      const savedData = await bulkUpdateEducation(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          state.education.persistedSnapshot = [...savedData];
          state.education.workingCopy = [...savedData];
          state.education.importSuggestions = {
            newItems: [],
            updatedItems: [],
          };
          state.education.isDirty = false;
          state.education.hasActiveSuggestions = false;
          state.education.isLoading = false;
        })
      );
    } catch (error) {
      console.error("[Education Slice] Save failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.education.error = "Failed to save changes.";
          state.education.isLoading = false;
          // Don't clear workingCopy on error - preserve user data!
        })
      );
    }
  },
  discardEducationChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = [...state.education.persistedSnapshot];
        state.education.importSuggestions = { newItems: [], updatedItems: [] };
        state.education.isDirty = false;
        state.education.hasActiveSuggestions = false;
      })
    ),
  applyEducationImportSuggestions: (suggestions) =>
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

        state.education.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.education.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.education.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptEducationSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.education;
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
            state.education.hasActiveSuggestions = false;
            state.education.isDirty = false;
          }
        }
      })
    ),
  acceptEducationItem: async (itemId: string, bulkUpdateEducation: (data: BulkUpdateEducationPayload) => Promise<EducationItem[]>) => {
    const { education } = get();
    const { workingCopy, persistedSnapshot } = education;
    
    set(
      produce((state: ProfileStoreState) => {
        state.education.isLoading = true;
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
      
      let bulkUpdatePayload: BulkUpdateEducationPayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        bulkUpdatePayload = {
          itemsToCreate: [{
            ...rest,
            start_date: normalizeDateForApi(rest.start_date),
            end_date: normalizeDateForApi(rest.end_date),
          }],
          itemsToUpdate: [],
          itemIdsToDelete: [],
        };
      } else {
        // This is an updated item
        bulkUpdatePayload = {
          itemsToCreate: [],
          itemsToUpdate: [{
            ...itemToAccept,
            start_date: normalizeDateForApi(itemToAccept.start_date),
            end_date: normalizeDateForApi(itemToAccept.end_date),
          }],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdateEducation(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.education.persistedSnapshot = [...savedData];
          state.education.workingCopy = [...savedData];
          state.education.isDirty = false;
          state.education.isLoading = false;
          state.education.error = null;
        })
      );
    } catch (error) {
      console.error("[Education Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.education.error = "Failed to accept changes.";
          state.education.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertEducationItem: async (itemId: string, bulkUpdateEducation: (data: BulkUpdateEducationPayload) => Promise<EducationItem[]>) => {
    const { education } = get();
    const { persistedSnapshot } = education;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.education.workingCopy = state.education.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.education.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.education.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdateEducationPayload = {
        itemsToCreate: [],
        itemsToUpdate: [{
          ...originalItem,
          start_date: normalizeDateForApi(originalItem.start_date),
          end_date: normalizeDateForApi(originalItem.end_date),
        }],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdateEducation(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.education.persistedSnapshot = [...savedData];
          state.education.workingCopy = [...savedData];
          state.education.isDirty = false;
          state.education.isLoading = false;
          state.education.error = null;
        })
      );
    } catch (error) {
      console.error("[Education Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.education.error = "Failed to revert changes.";
          state.education.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },

  discardEducationSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.education;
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
          state.education.hasActiveSuggestions = false;
          state.education.isDirty = false;
        } else {
          state.education.hasActiveSuggestions = true;
        }
      })
    ),
  setEducationLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.isLoading = isLoading;
      })
    ),
  setEducationError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.error = error;
        state.education.isLoading = false;
      })
    ),
  // Modal control implementations
  openEducationItemModal: (itemId?: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.isItemModalOpen = true;
        state.education.editingItemId = itemId || null;
      })
    ),
  closeEducationItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.isItemModalOpen = false;
        state.education.editingItemId = null;
      })
    ),
});
