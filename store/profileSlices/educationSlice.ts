import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, EducationItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Education section of the profile store.
 */
export interface EducationSlice {
  education: ProfileSectionState<EducationItem[]>;
  loadEducation: (persistedData: EducationItem[]) => void;
  addEducationItemWorkingCopy: (
    newItemData: Omit<EducationItem, "id" | "display_order">
  ) => void;
  updateEducationItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<EducationItem>
  ) => void;
  deleteEducationItemWorkingCopy: (itemId: string) => void;
  reorderEducationItemsWorkingCopy: (reorderedItems: EducationItem[]) => void;
  revertEducation: () => void;
  markEducationPersisted: (newPersistedData: EducationItem[]) => void;
  applyEducationItemSuggestion: (
    itemId: string,
    suggestionData: Partial<EducationItem>
  ) => void;
  applyEducationSectionSuggestion: (suggestions: EducationItem[]) => void;
  setEducationLoading: (isLoading: boolean) => void;
  setEducationError: (error: string | null) => void;
  openEducationItemModal: (itemId?: string) => void;
  closeEducationItemModal: () => void;
}

const initialEducationState: ProfileSectionState<EducationItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  isItemModalOpen: false,
  editingItemId: null,
  isLoading: false,
  error: null,
};

export const createEducationSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  EducationSlice
> = (set, _get) => ({
  education: initialEducationState,
  loadEducation: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = [...persistedData];
        state.education.persistedSnapshot = [...persistedData];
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
        }
      })
    ),
  deleteEducationItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = state.education.workingCopy.filter(
          (item) => item.id !== itemId
        );
      })
    ),
  reorderEducationItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = reorderedItems.map((item, index) => ({
          ...item,
          display_order: index,
        }));
      })
    ),
  revertEducation: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = [...state.education.persistedSnapshot];
      })
    ),
  markEducationPersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.persistedSnapshot = [...newPersistedData];
        state.education.workingCopy = [...newPersistedData];
        state.education.isLoading = false;
      })
    ),
  applyEducationItemSuggestion: (itemId, suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.education.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.education.workingCopy[itemIndex] = {
            ...state.education.workingCopy[itemIndex],
            ...suggestionData,
          };
        }
      })
    ),
  applyEducationSectionSuggestion: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.education.workingCopy = suggestions.map((item, index) => ({
          ...item,
          display_order: index,
        }));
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
  openEducationItemModal: (itemId) =>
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
