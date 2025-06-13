import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, VolunteerExperienceItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Volunteer Experience section of the profile store.
 */
export interface VolunteerExperienceSlice {
  volunteerExperience: ProfileSectionState<VolunteerExperienceItem[]>;
  loadVolunteerExperience: (persistedData: VolunteerExperienceItem[]) => void;
  addVolunteerExperienceItemWorkingCopy: (
    newItemData: Omit<VolunteerExperienceItem, "id" | "display_order">
  ) => void;
  updateVolunteerExperienceItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<VolunteerExperienceItem>
  ) => void;
  deleteVolunteerExperienceItemWorkingCopy: (itemId: string) => void;
  reorderVolunteerExperienceItemsWorkingCopy: (
    reorderedItems: VolunteerExperienceItem[]
  ) => void;
  revertVolunteerExperience: () => void;
  markVolunteerExperiencePersisted: (
    newPersistedData: VolunteerExperienceItem[]
  ) => void;
  applyVolunteerExperienceItemSuggestion: (
    itemId: string,
    suggestionData: Partial<VolunteerExperienceItem>
  ) => void;
  applyVolunteerExperienceSectionSuggestion: (
    suggestions: VolunteerExperienceItem[]
  ) => void;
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
  isItemModalOpen: false,
  editingItemId: null,
  isLoading: false,
  error: null,
};

export const createVolunteerExperienceSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  VolunteerExperienceSlice
> = (set, _get) => ({
  volunteerExperience: initialVolunteerExperienceState,
  loadVolunteerExperience: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = [...persistedData];
        state.volunteerExperience.persistedSnapshot = [...persistedData];
        state.volunteerExperience.isLoading = false;
        state.volunteerExperience.error = null;
      })
    ),
  addVolunteerExperienceItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = `temp-${Date.now()}`;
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
      })
    ),
  revertVolunteerExperience: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = [
          ...state.volunteerExperience.persistedSnapshot,
        ];
      })
    ),
  markVolunteerExperiencePersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.persistedSnapshot = [...newPersistedData];
        state.volunteerExperience.workingCopy = [...newPersistedData];
        state.volunteerExperience.isLoading = false;
      })
    ),
  applyVolunteerExperienceItemSuggestion: (itemId, suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.volunteerExperience.workingCopy[itemIndex] = {
            ...state.volunteerExperience.workingCopy[itemIndex],
            ...suggestionData,
          };
        }
      })
    ),
  applyVolunteerExperienceSectionSuggestion: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = suggestions.map(
          (item, index) => ({
            ...item,
            display_order: index,
          })
        );
      })
    ),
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
  openVolunteerExperienceItemModal: (itemId) =>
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
