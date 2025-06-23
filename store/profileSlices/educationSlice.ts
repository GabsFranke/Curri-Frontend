import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  EducationItem,
  ImportSuggestions,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { bulkUpdateEducation } from "@/lib/apiClient";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/store/profileSlices/types";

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
  deleteEducationItemWorkingCopy: (itemId: string) => void;
  reorderEducationItemsWorkingCopy: (reorderedItems: EducationItem[]) => void;
  saveEducationSuccess: (savedData: EducationItem[]) => void;
  saveEducationChanges: () => Promise<void>;
  discardEducationChanges: () => void;
  applyEducationImportSuggestions: (
    suggestions: ImportSuggestions<EducationItem>
  ) => void;
  acceptEducationSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardEducationSuggestion: (itemId: string, type: "new" | "updated") => void;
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
        const newId = `temp-${Date.now()}`; // Temporary ID for client-side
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
  saveEducationChanges: async () => {
    const { education } = get();
    const { workingCopy, persistedSnapshot } = education;

    set(
      produce((state: ProfileStoreState) => {
        state.education.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateEducationItemDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => ({
          ...rest,
          start_date: normalizeDateForApi(rest.start_date),
          end_date: normalizeDateForApi(rest.end_date),
        }));

      const itemsToUpdate: UpdateEducationItemDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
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

      const savedData = await bulkUpdateEducation({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.education.persistedSnapshot = [...savedData];
          state.education.workingCopy = [...savedData];
          state.education.persistedSuggestions = null;
          state.education.isDirty = false;
          state.education.hasActiveSuggestions = false;
          state.education.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.education.error = "Failed to save changes.";
          state.education.isLoading = false;
        })
      );
    }
  },
  discardEducationChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = [...state.education.persistedSnapshot];
        state.education.persistedSuggestions = null;
        state.education.isDirty = false;
        state.education.hasActiveSuggestions = false;
      })
    ),
  applyEducationImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.importSuggestions = suggestions;
        state.education.hasActiveSuggestions =
          suggestions.newItems.length > 0 ||
          suggestions.updatedItems.length > 0;
        state.education.isDirty = state.education.hasActiveSuggestions;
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
        state.education.hasActiveSuggestions =
          importSuggestions.newItems.length > 0 ||
          importSuggestions.updatedItems.length > 0;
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
