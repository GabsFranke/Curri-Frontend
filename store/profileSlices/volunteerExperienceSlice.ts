import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  VolunteerExperienceItem,
  ImportSuggestions,
  BulkUpdateVolunteerExperiencePayload,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/lib/validation/schemas/volunteerExperienceSchema";
import { v4 as uuidv4 } from "uuid";

/**
 * Defines the state and actions for the Volunteer Experience section of the profile store.
 */
export interface VolunteerExperienceSlice {
  volunteerExperience: ProfileSectionState<VolunteerExperienceItem[]>;
  loadVolunteerExperience: (serverData: VolunteerExperienceItem[]) => void;
  addVolunteerExperienceItemWorkingCopy: (
    newItemData: Omit<VolunteerExperienceItem, "id" | "display_order">
  ) => void;
  updateVolunteerExperienceItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<VolunteerExperienceItem>
  ) => void;
  updateVolunteerExperienceHighlight: (
    itemId: string,
    highlightIndex: number,
    newHighlight: string
  ) => void;
  addVolunteerExperienceHighlight: (itemId: string, highlight: string) => void;
  removeVolunteerExperienceHighlight: (itemId: string, highlightIndex: number) => void;
  addVolunteerExperienceMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  updateVolunteerExperienceMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  removeVolunteerExperienceMetadataField: (itemId: string, field: string) => void;
  deleteVolunteerExperienceItemWorkingCopy: (itemId: string) => void;
  reorderVolunteerExperienceItemsWorkingCopy: (
    reorderedItems: VolunteerExperienceItem[]
  ) => void;
  saveVolunteerExperienceSuccess: (
    savedData: VolunteerExperienceItem[]
  ) => void;
  discardVolunteerExperienceChanges: () => void;
  saveVolunteerExperienceChanges: (
    bulkUpdateVolunteerExperience: (
      data: BulkUpdateVolunteerExperiencePayload
    ) => Promise<VolunteerExperienceItem[]>
  ) => Promise<void>;
  applyVolunteerExperienceImportSuggestions: (
    suggestions: ImportSuggestions<VolunteerExperienceItem>
  ) => void;
  acceptVolunteerExperienceSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  discardVolunteerExperienceSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  acceptVolunteerExperienceItem: (
    itemId: string,
    bulkUpdateVolunteerExperience: (
      data: BulkUpdateVolunteerExperiencePayload
    ) => Promise<VolunteerExperienceItem[]>
  ) => Promise<void>;
  revertVolunteerExperienceItem: (
    itemId: string,
    bulkUpdateVolunteerExperience: (
      data: BulkUpdateVolunteerExperiencePayload
    ) => Promise<VolunteerExperienceItem[]>
  ) => Promise<void>;
  setVolunteerExperienceLoading: (isLoading: boolean) => void;
  setVolunteerExperienceError: (error: string | null) => void;
  openVolunteerExperienceItemModal: (itemId?: string) => void;
  closeVolunteerExperienceItemModal: () => void;
}

const initialVolunteerExperienceState: ProfileSectionState<
  VolunteerExperienceItem[]
> = {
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

export const createVolunteerExperienceSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  VolunteerExperienceSlice
> = (set, get) => ({
  volunteerExperience: initialVolunteerExperienceState,
  loadVolunteerExperience: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.volunteerExperience.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.volunteerExperience.hasActiveSuggestions) {
          state.volunteerExperience.workingCopy = [...serverData];
          state.volunteerExperience.isDirty = false;
        }

        state.volunteerExperience.isLoading = false;
        state.volunteerExperience.error = null;
      })
    ),
  addVolunteerExperienceItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = uuidv4(); // Temporary UUID for client-side
        const newOrder = state.volunteerExperience.workingCopy.length;
        const newItem: VolunteerExperienceItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          description: newItemData.description || "",
        };
        state.volunteerExperience.workingCopy.push(newItem);
      })
    ),
  updateVolunteerExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.volunteerExperience.workingCopy[itemIndex] = {
            ...state.volunteerExperience.workingCopy[itemIndex],
            ...updatedFields,
          };
          state.volunteerExperience.isDirty = true;
        }
      })
    ),
  updateVolunteerExperienceHighlight: (itemId, highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.volunteerExperience.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights[highlightIndex] = newHighlight;
              state.volunteerExperience.isDirty = true;
            }
          }
        }
      })
    ),
  addVolunteerExperienceHighlight: (itemId, highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.volunteerExperience.workingCopy[itemIndex];
          if (!item.highlights) {
            item.highlights = [];
          }
          if (Array.isArray(item.highlights)) {
            item.highlights.push(highlight);
            state.volunteerExperience.isDirty = true;
          }
        }
      })
    ),
  removeVolunteerExperienceHighlight: (itemId, highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.volunteerExperience.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights.splice(highlightIndex, 1);
              state.volunteerExperience.isDirty = true;
            }
          }
        }
      })
    ),
  addVolunteerExperienceMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.volunteerExperience.workingCopy[itemIndex];
          if (!item.metadata) {
            item.metadata = {};
          }
          if (typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.volunteerExperience.isDirty = true;
          }
        }
      })
    ),
  updateVolunteerExperienceMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.volunteerExperience.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.volunteerExperience.isDirty = true;
          }
        }
      })
    ),
  removeVolunteerExperienceMetadataField: (itemId, field) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.volunteerExperience.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            delete (item.metadata as Record<string, unknown>)[field];
            state.volunteerExperience.isDirty = true;
          }
        }
      })
    ),
  deleteVolunteerExperienceItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy =
          state.volunteerExperience.workingCopy.filter(
            (item) => item.id !== itemId
          );
        state.volunteerExperience.isDirty = true;
      })
    ),
  reorderVolunteerExperienceItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = reorderedItems.map(
          (item, index) => ({
            ...item,
            display_order: index,
          })
        );
        state.volunteerExperience.isDirty = true;
      })
    ),
  saveVolunteerExperienceSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.persistedSnapshot = [...savedData];
        state.volunteerExperience.workingCopy = [...savedData];
        state.volunteerExperience.importSuggestions = {
          newItems: [],
          updatedItems: [],
        };
        state.volunteerExperience.isDirty = false;
        state.volunteerExperience.hasActiveSuggestions = false;
        state.volunteerExperience.isLoading = false;
      })
    ),
  discardVolunteerExperienceChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = [
          ...state.volunteerExperience.persistedSnapshot,
        ];
        state.volunteerExperience.importSuggestions = {
          newItems: [],
          updatedItems: [],
        };
        state.volunteerExperience.isDirty = false;
        state.volunteerExperience.hasActiveSuggestions = false;
      })
    ),
  saveVolunteerExperienceChanges: async (bulkUpdateVolunteerExperience) => {
    const { volunteerExperience } = get();
    let { workingCopy } = volunteerExperience;
    const { persistedSnapshot, importSuggestions } = volunteerExperience;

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
              display_order: state.volunteerExperience.workingCopy.length,
            };
            state.volunteerExperience.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex =
              state.volunteerExperience.workingCopy.findIndex(
                (item) => item.id === updatedItem.id
              );
            if (existingIndex !== -1) {
              state.volunteerExperience.workingCopy[existingIndex] =
                updatedItem;
            } else {
              state.volunteerExperience.workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.volunteerExperience.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateVolunteerExperienceItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map(({ id: _id, ...rest }) => ({
          // Destructure id to omit it
          ...rest,
          start_date: normalizeDateForApi(rest.start_date),
          end_date: normalizeDateForApi(rest.end_date),
        }));

      const itemsToUpdate: UpdateVolunteerExperienceItemDto[] = workingCopy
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

      const savedData = await bulkUpdateVolunteerExperience({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.persistedSnapshot = [...savedData];
          state.volunteerExperience.workingCopy = [...savedData];
          state.volunteerExperience.importSuggestions = {
            newItems: [],
            updatedItems: [],
          };
          state.volunteerExperience.isDirty = false;
          state.volunteerExperience.hasActiveSuggestions = false;
          state.volunteerExperience.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.error = "Failed to save changes.";
          state.volunteerExperience.isLoading = false;
        })
      );
    }
  },
  applyVolunteerExperienceImportSuggestions: (suggestions) =>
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

        state.volunteerExperience.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.volunteerExperience.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.volunteerExperience.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptVolunteerExperienceSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.volunteerExperience;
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
            state.volunteerExperience.hasActiveSuggestions = false;
            state.volunteerExperience.isDirty = false;
          }
        }
      })
    ),

  discardVolunteerExperienceSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.volunteerExperience;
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
          state.volunteerExperience.hasActiveSuggestions = false;
          state.volunteerExperience.isDirty = false;
        } else {
          state.volunteerExperience.hasActiveSuggestions = true;
        }
      })
    ),
  acceptVolunteerExperienceItem: async (itemId: string, bulkUpdateVolunteerExperience: (data: BulkUpdateVolunteerExperiencePayload) => Promise<VolunteerExperienceItem[]>) => {
    const { volunteerExperience } = get();
    const { workingCopy, persistedSnapshot } = volunteerExperience;
    
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isLoading = true;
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
      
      let bulkUpdatePayload: BulkUpdateVolunteerExperiencePayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        const normalizedStartDate = normalizeDateForApi(rest.start_date);
        if (!normalizedStartDate) {
          throw new Error('Start date is required for volunteer experience items');
        }
        
        bulkUpdatePayload = {
          itemsToCreate: [{
            role: rest.role,
            organization: rest.organization,
            start_date: normalizedStartDate,
            cause: rest.cause || null,
            end_date: normalizeDateForApi(rest.end_date) || null,
            description: rest.description || null,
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
            role: itemToAccept.role,
            organization: itemToAccept.organization,
            start_date: normalizeDateForApi(itemToAccept.start_date),
            cause: itemToAccept.cause || null,
            end_date: normalizeDateForApi(itemToAccept.end_date) || null,
            description: itemToAccept.description || null,
            display_order: itemToAccept.display_order,
            highlights: itemToAccept.highlights || null,
            metadata: itemToAccept.metadata || null,
          }],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdateVolunteerExperience(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.volunteerExperience.persistedSnapshot = [...savedData];
          state.volunteerExperience.workingCopy = [...savedData];
          state.volunteerExperience.isDirty = false;
          state.volunteerExperience.isLoading = false;
          state.volunteerExperience.error = null;
        })
      );
    } catch (error) {
      console.error("[VolunteerExperience Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.error = "Failed to accept changes.";
          state.volunteerExperience.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertVolunteerExperienceItem: async (itemId: string, bulkUpdateVolunteerExperience: (data: BulkUpdateVolunteerExperiencePayload) => Promise<VolunteerExperienceItem[]>) => {
    const { volunteerExperience } = get();
    const { persistedSnapshot } = volunteerExperience;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.workingCopy = state.volunteerExperience.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.volunteerExperience.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdateVolunteerExperiencePayload = {
        itemsToCreate: [],
        itemsToUpdate: [{
          id: originalItem.id,
          role: originalItem.role,
          organization: originalItem.organization,
          start_date: normalizeDateForApi(originalItem.start_date),
          cause: originalItem.cause || null,
          end_date: normalizeDateForApi(originalItem.end_date) || null,
          description: originalItem.description || null,
          display_order: originalItem.display_order,
          highlights: originalItem.highlights || null,
          metadata: originalItem.metadata || null,
        }],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdateVolunteerExperience(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.volunteerExperience.persistedSnapshot = [...savedData];
          state.volunteerExperience.workingCopy = [...savedData];
          state.volunteerExperience.isDirty = false;
          state.volunteerExperience.isLoading = false;
          state.volunteerExperience.error = null;
        })
      );
    } catch (error) {
      console.error("[VolunteerExperience Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.error = "Failed to revert changes.";
          state.volunteerExperience.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  setVolunteerExperienceLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isLoading = isLoading;
      })
    ),
  setVolunteerExperienceError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.error = error;
        state.volunteerExperience.isLoading = false;
      })
    ),
  openVolunteerExperienceItemModal: (itemId?: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isItemModalOpen = true;
        state.volunteerExperience.editingItemId = itemId || null;
      })
    ),
  closeVolunteerExperienceItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isItemModalOpen = false;
        state.volunteerExperience.editingItemId = null;
      })
    ),
});
