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

  loadAwards: (serverData) => {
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

  setAwardsLoading: (isLoading) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = isLoading;
      })
    );
  },

  setAwardsError: (error) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.error = error;
        state.awards.isLoading = false;
      })
    );
  },

  saveAwardsSuccess: (savedData) => {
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

  saveAwardsChanges: async (bulkUpdateAwards) => {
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

  applyAwardsImportSuggestions: (suggestions) =>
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

        state.awards.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.awards.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.awards.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptAwardSuggestion: (itemId, type) =>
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

  discardAwardSuggestion: (itemId, type) =>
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

  openAwardItemModal: (itemId?: string | null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = true;
        state.awards.editingItemId = itemId || null;
        state.awards.error = null;
      })
    );
  },

  closeAwardItemModal: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = false;
        state.awards.editingItemId = null;
      })
    );
  },
});
