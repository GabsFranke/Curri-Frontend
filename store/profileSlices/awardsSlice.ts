import { StateCreator } from "zustand";
import { produce } from "immer";
import { ProfileSectionState, AwardItem, ImportSuggestions } from "./types";
import { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import { BulkUpdateAwardsPayload } from "./types";
import {
  CreateAwardDto,
  UpdateAwardDto,
} from "@/lib/validation/schemas/awardSchema";
import { v4 as uuidv4 } from "uuid";

type AwardsDataState = ProfileSectionState<AwardItem[]>;

export interface AwardsSlice {
  awards: AwardsDataState;
  loadAwards: (serverData: AwardItem[]) => void;
  addAwardItemWorkingCopy: (
    newItemData: Omit<AwardItem, "id" | "display_order">
  ) => void;
  updateAwardItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<AwardItem>
  ) => void;
  updateAwardsHighlight: (
    itemId: string,
    highlightIndex: number,
    newHighlight: string
  ) => void;
  addAwardsHighlight: (itemId: string, highlight: string) => void;
  removeAwardsHighlight: (itemId: string, highlightIndex: number) => void;
  addAwardsMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  updateAwardsMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  removeAwardsMetadataField: (itemId: string, field: string) => void;
  deleteAwardItemWorkingCopy: (itemId: string) => void;
  reorderAwardItemsWorkingCopy: (reorderedItems: AwardItem[]) => void;
  setAwardsLoading: (isLoading: boolean) => void;
  setAwardsError: (error: string | null) => void;
  saveAwardsSuccess: (savedData: AwardItem[]) => void;
  saveAwardsChanges: (
    bulkUpdateAwards: (data: BulkUpdateAwardsPayload) => Promise<AwardItem[]>
  ) => Promise<void>;
  discardAwardsChanges: () => void;
  applyAwardsImportSuggestions: (
    suggestions: ImportSuggestions<AwardItem>
  ) => void;
  acceptAwardSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardAwardSuggestion: (itemId: string, type: "new" | "updated") => void;
  acceptAwardItem: (
    itemId: string,
    bulkUpdateAwards: (data: BulkUpdateAwardsPayload) => Promise<AwardItem[]>
  ) => Promise<void>;
  revertAwardItem: (
    itemId: string,
    bulkUpdateAwards: (data: BulkUpdateAwardsPayload) => Promise<AwardItem[]>
  ) => Promise<void>;
  openAwardItemModal: (itemId?: string | null) => void;
  closeAwardItemModal: () => void;
}

const initialAwardsDataState: AwardsDataState = {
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

export const createAwardsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  AwardsSlice
> = (set, get) => ({
  awards: initialAwardsDataState,

  loadAwards: (serverData: AwardItem[]) => {
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.awards.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.awards.hasActiveSuggestions) {
          state.awards.workingCopy = [...serverData];
          state.awards.isDirty = false;
        }

        state.awards.isLoading = false;
        state.awards.error = null;
      })
    );
  },
  addAwardItemWorkingCopy: (newItemData: Omit<AwardItem, "id" | "display_order">) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = uuidv4();
        const newOrder = state.awards.workingCopy.length;
        const newItem: AwardItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
        };
        state.awards.workingCopy.push(newItem);
        state.awards.isDirty = true;
      })
    ),
  updateAwardItemWorkingCopy: (itemId: string, updatedFields: Partial<AwardItem>) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.awards.workingCopy[itemIndex] = {
            ...state.awards.workingCopy[itemIndex],
            ...updatedFields,
          };
          state.awards.isDirty = true;
        }
      })
    ),
  updateAwardsHighlight: (itemId: string, highlightIndex: number, newHighlight: string) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.awards.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights[highlightIndex] = newHighlight;
              state.awards.isDirty = true;
            }
          }
        }
      })
    ),
  addAwardsHighlight: (itemId: string, highlight: string) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.awards.workingCopy[itemIndex];
          if (!item.highlights) {
            item.highlights = [];
          }
          if (Array.isArray(item.highlights)) {
            item.highlights.push(highlight);
            state.awards.isDirty = true;
          }
        }
      })
    ),
  removeAwardsHighlight: (itemId: string, highlightIndex: number) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.awards.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights.splice(highlightIndex, 1);
              state.awards.isDirty = true;
            }
          }
        }
      })
    ),
  addAwardsMetadataField: (itemId: string, field: string, value: unknown) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.awards.workingCopy[itemIndex];
          if (!item.metadata) {
            item.metadata = {};
          }
          if (typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.awards.isDirty = true;
          }
        }
      })
    ),
  updateAwardsMetadataField: (itemId: string, field: string, value: unknown) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.awards.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.awards.isDirty = true;
          }
        }
      })
    ),
  removeAwardsMetadataField: (itemId: string, field: string) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.awards.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            delete (item.metadata as Record<string, unknown>)[field];
            state.awards.isDirty = true;
          }
        }
      })
    ),
  deleteAwardItemWorkingCopy: (itemId: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = state.awards.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.awards.isDirty = true;
      })
    ),
  reorderAwardItemsWorkingCopy: (reorderedItems: AwardItem[]) =>
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = reorderedItems.map((item: AwardItem, index: number) => ({
          ...item,
          display_order: index,
        }));
        state.awards.isDirty = true;
      })
    ),

  setAwardsLoading: (isLoading: boolean) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = isLoading;
      })
    );
  },

  setAwardsError: (error: string | null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.error = error;
        state.awards.isLoading = false;
      })
    );
  },

  saveAwardsSuccess: (savedData: AwardItem[]) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.persistedSnapshot = [...savedData];
        state.awards.workingCopy = [...savedData];
        state.awards.importSuggestions = { newItems: [], updatedItems: [] };
        state.awards.isDirty = false;
        state.awards.hasActiveSuggestions = false;
        state.awards.isLoading = false;
      })
    );
  },

  saveAwardsChanges: async (bulkUpdateAwards: (data: BulkUpdateAwardsPayload) => Promise<AwardItem[]>) => {
    const { awards } = get();
    let { workingCopy } = awards;
    const { persistedSnapshot, importSuggestions } = awards;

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
              display_order: state.awards.workingCopy.length,
            };
            state.awards.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.awards.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.awards.workingCopy[existingIndex] = updatedItem;
            } else {
              state.awards.workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.awards.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateAwardDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map(({ id: _id, ...rest }) => ({
          // Destructure id to omit it
          ...rest,
          date: normalizeDateForApi(rest.date),
        }));

      const itemsToUpdate: UpdateAwardDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({
          ...item,
          date: normalizeDateForApi(item.date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdateAwards({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.awards.persistedSnapshot = [...savedData];
          state.awards.workingCopy = [...savedData];
          state.awards.importSuggestions = { newItems: [], updatedItems: [] };
          state.awards.isDirty = false;
          state.awards.hasActiveSuggestions = false;
          state.awards.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.awards.error = "Failed to save changes.";
          state.awards.isLoading = false;
        })
      );
    }
  },

  discardAwardsChanges: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = [...state.awards.persistedSnapshot];
        state.awards.importSuggestions = { newItems: [], updatedItems: [] };
        state.awards.isDirty = false;
        state.awards.hasActiveSuggestions = false;
      })
    );
  },

  applyAwardsImportSuggestions: (suggestions: ImportSuggestions<AwardItem>) =>
    set(
      produce((state: ProfileStoreState) => {
        // Store suggestions for UI display (showing what was imported)
        // Don't auto-accept into working copy yet - wait for save or manual acceptance
        const newItemsWithIds = suggestions.newItems.map((item: AwardItem) => ({
          ...item,
          id: item.id || uuidv4(),
        }));

        const updatedItemsWithIds = suggestions.updatedItems.map((item: AwardItem) => ({
          ...item,
          id: item.id || uuidv4(),
        }));

        state.awards.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.awards.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.awards.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptAwardSuggestion: (itemId: string, type: "new" | "updated") =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.awards;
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
            state.awards.hasActiveSuggestions = false;
            state.awards.isDirty = false;
          }
        }
      })
    ),

  discardAwardSuggestion: (itemId: string, type: "new" | "updated") =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.awards;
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
          state.awards.hasActiveSuggestions = false;
          state.awards.isDirty = false;
        } else {
          state.awards.hasActiveSuggestions = true;
        }
      })
    ),
  acceptAwardItem: async (itemId: string, bulkUpdateAwards: (data: BulkUpdateAwardsPayload) => Promise<AwardItem[]>) => {
    const { awards } = get();
    const { workingCopy, persistedSnapshot } = awards;
    
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = true;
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
      
      let bulkUpdatePayload: BulkUpdateAwardsPayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        bulkUpdatePayload = {
          itemsToCreate: [{
            title: rest.title,
            awarder: rest.awarder || null,
            date: normalizeDateForApi(rest.date) || null,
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
            title: itemToAccept.title,
            awarder: itemToAccept.awarder || null,
            date: normalizeDateForApi(itemToAccept.date) || null,
            description: itemToAccept.description || null,
            display_order: itemToAccept.display_order,
            highlights: itemToAccept.highlights || null,
            metadata: itemToAccept.metadata || null,
          }],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdateAwards(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.awards.persistedSnapshot = [...savedData];
          state.awards.workingCopy = [...savedData];
          state.awards.isDirty = false;
          state.awards.isLoading = false;
          state.awards.error = null;
        })
      );
    } catch (error) {
      console.error("[Awards Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.awards.error = "Failed to accept changes.";
          state.awards.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertAwardItem: async (itemId: string, bulkUpdateAwards: (data: BulkUpdateAwardsPayload) => Promise<AwardItem[]>) => {
    const { awards } = get();
    const { persistedSnapshot } = awards;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.awards.workingCopy = state.awards.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.awards.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdateAwardsPayload = {
        itemsToCreate: [],
        itemsToUpdate: [{
          id: originalItem.id,
          title: originalItem.title,
          awarder: originalItem.awarder || null,
          date: normalizeDateForApi(originalItem.date) || null,
          description: originalItem.description || null,
          display_order: originalItem.display_order,
          highlights: originalItem.highlights || null,
          metadata: originalItem.metadata || null,
        }],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdateAwards(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.awards.persistedSnapshot = [...savedData];
          state.awards.workingCopy = [...savedData];
          state.awards.isDirty = false;
          state.awards.isLoading = false;
          state.awards.error = null;
        })
      );
    } catch (error) {
      console.error("[Awards Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.awards.error = "Failed to revert changes.";
          state.awards.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },

  openAwardItemModal: (itemId?: string | null) =>
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = true;
        state.awards.editingItemId = itemId || null;
        state.awards.error = null;
      })
    ),

  closeAwardItemModal: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = false;
        state.awards.editingItemId = null;
      })
    );
  },
});
