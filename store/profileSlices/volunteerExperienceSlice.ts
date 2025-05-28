import { StateCreator } from "zustand";
import type { ProfileSectionState, VolunteerExperienceItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the VolunteerExperience section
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
}

const initialVolunteerExperienceState: ProfileSectionState<
  VolunteerExperienceItem[]
> = {
  workingCopy: [],
  persistedSnapshot: [],
  isDirty: false,
  isLoading: false,
  error: null,
};

export const createVolunteerExperienceSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  VolunteerExperienceSlice
> = (set, get) => ({
  volunteerExperience: initialVolunteerExperienceState,
  loadVolunteerExperience: (persistedData) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],
        isDirty: false,
        isLoading: false,
        error: null,
      },
    })),
  addVolunteerExperienceItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`;
      const newOrder = state.volunteerExperience.workingCopy.length;
      const newItem: VolunteerExperienceItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        organization: newItemData.organization || "", // organization is required
        role: newItemData.role || "", // role is required
      };
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: [...state.volunteerExperience.workingCopy, newItem],
          isDirty: true,
        },
      };
    }),
  updateVolunteerExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: state.volunteerExperience.workingCopy.map(
          (item: VolunteerExperienceItem) =>
            item.id === itemId ? { ...item, ...updatedFields } : item
        ),
        isDirty: true,
      },
    })),
  deleteVolunteerExperienceItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: state.volunteerExperience.workingCopy.filter(
          (item: VolunteerExperienceItem) => item.id !== itemId
        ),
        isDirty: true,
      },
    })),
  reorderVolunteerExperienceItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: reorderedItems.map(
          (item: VolunteerExperienceItem, index) => ({
            ...item,
            display_order: index,
          })
        ),
        isDirty: true,
      },
    })),
  revertVolunteerExperience: () =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: [...state.volunteerExperience.persistedSnapshot],
        isDirty: false,
      },
    })),
  markVolunteerExperiencePersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],
        isDirty: false,
        isLoading: false,
      },
    })),
  applyVolunteerExperienceItemSuggestion: (itemId, suggestionData) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: state.volunteerExperience.workingCopy.map(
          (item: VolunteerExperienceItem) =>
            item.id === itemId ? { ...item, ...suggestionData } : item
        ),
        isDirty: true,
      },
    })),
  applyVolunteerExperienceSectionSuggestion: (suggestions) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        workingCopy: suggestions.map(
          (item: VolunteerExperienceItem, index) => ({
            ...item,
            display_order: index,
          })
        ),
        isDirty: true,
      },
    })),
  setVolunteerExperienceLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        isLoading,
      },
    })),
  setVolunteerExperienceError: (error) =>
    set((state: ProfileStoreState) => ({
      volunteerExperience: {
        ...state.volunteerExperience,
        error,
        isLoading: false,
      },
    })),
});
