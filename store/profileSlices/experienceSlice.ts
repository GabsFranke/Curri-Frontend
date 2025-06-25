import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  ExperienceItem,
  ImportSuggestions,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/store/profileSlices/types";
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
  deleteExperienceItemWorkingCopy: (itemId: string) => void;
  reorderExperienceItemsWorkingCopy: (reorderedItems: ExperienceItem[]) => void;
  saveExperienceSuccess: (savedData: ExperienceItem[]) => void;
  saveExperienceChanges: (bulkUpdateExperience: (data: any) => Promise<ExperienceItem[]>) => Promise<void>;
  discardExperienceChanges: () => void;
  applyExperienceImportSuggestions: (
    suggestions: ImportSuggestions<ExperienceItem>
  ) => void;
  acceptExperienceSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardExperienceSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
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
    let { workingCopy, persistedSnapshot, importSuggestions } = experience;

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
              state.experience.workingCopy.push(updatedItem);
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
      const itemsToCreate = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map((item): CreateExperienceItemDto | null => {
          const normalizedstart_date = normalizeDateForApi(item.start_date);
          if (!normalizedstart_date) return null; // Skip items without a valid start date

          return {
            job_title: item.job_title,
            company_name: item.company_name,
            location: item.location,
            description: item.description,
            display_order: item.display_order,
            highlights: item.highlights,
            metadata: item.metadata,
            start_date: normalizedstart_date,
            end_date: normalizeDateForApi(item.end_date),
          };
        })
        .filter((item): item is CreateExperienceItemDto => item !== null);

      const itemsToUpdate: UpdateExperienceItemDto[] = workingCopy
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

      const savedData = await bulkUpdateExperience({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.experience.persistedSnapshot = [...savedData];
          state.experience.workingCopy = [...savedData];
          state.experience.importSuggestions = { newItems: [], updatedItems: [] };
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

          // Remove from suggestions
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
          if (importSuggestions.newItems.length === 0 && importSuggestions.updatedItems.length === 0) {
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
        if (importSuggestions.newItems.length === 0 && importSuggestions.updatedItems.length === 0) {
          state.experience.hasActiveSuggestions = false;
          state.experience.isDirty = false;
        } else {
          state.experience.hasActiveSuggestions = true;
        }
      })
    ),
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
