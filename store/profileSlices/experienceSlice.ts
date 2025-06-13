import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, ExperienceItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Experience section of the profile store.
 */
export interface ExperienceSlice {
  experience: ProfileSectionState<ExperienceItem[]>;
  loadExperience: (persistedData: ExperienceItem[]) => void;
  addExperienceItemWorkingCopy: (
    newItemData: Omit<ExperienceItem, "id" | "display_order">
  ) => void;
  updateExperienceItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<ExperienceItem>
  ) => void;
  deleteExperienceItemWorkingCopy: (itemId: string) => void;
  reorderExperienceItemsWorkingCopy: (reorderedItems: ExperienceItem[]) => void;
  revertExperience: () => void;
  markExperiencePersisted: (newPersistedData: ExperienceItem[]) => void;
  applyExperienceItemSuggestion: (
    itemId: string,
    suggestionData: Partial<ExperienceItem>
  ) => void;
  applyExperienceSectionSuggestion: (suggestions: ExperienceItem[]) => void;
  setExperienceLoading: (isLoading: boolean) => void;
  setExperienceError: (error: string | null) => void;
  openExperienceItemModal: (itemId?: string) => void;
  closeExperienceItemModal: () => void;
}

const initialExperienceState: ProfileSectionState<ExperienceItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  isItemModalOpen: false,
  editingItemId: null,
  isLoading: false,
  error: null,
};

export const createExperienceSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  ExperienceSlice
> = (set, _get) => ({
  experience: initialExperienceState,
  loadExperience: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = [...persistedData];
        state.experience.persistedSnapshot = [...persistedData];
        state.experience.isLoading = false;
        state.experience.error = null;
      })
    ),
  addExperienceItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = `temp-${Date.now()}`; // Temporary ID for client-side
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
        }
      })
    ),
  deleteExperienceItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = state.experience.workingCopy.filter(
          (item) => item.id !== itemId
        );
      })
    ),
  reorderExperienceItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = reorderedItems.map((item, index) => ({
          ...item,
          display_order: index,
        }));
      })
    ),
  revertExperience: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = [...state.experience.persistedSnapshot];
      })
    ),
  markExperiencePersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.persistedSnapshot = [...newPersistedData];
        state.experience.workingCopy = [...newPersistedData]; // Sync working copy
        state.experience.isLoading = false;
      })
    ),
  applyExperienceItemSuggestion: (itemId, suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.experience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.experience.workingCopy[itemIndex] = {
            ...state.experience.workingCopy[itemIndex],
            ...suggestionData,
          };
        }
      })
    ),
  applyExperienceSectionSuggestion: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.experience.workingCopy = suggestions.map((item, index) => ({
          ...item,
          display_order: index, // Ensure display_order is set
        }));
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
  openExperienceItemModal: (itemId) =>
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
