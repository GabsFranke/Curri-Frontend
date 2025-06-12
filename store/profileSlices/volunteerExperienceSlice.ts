import { StateCreator } from "zustand";
import type { ProfileSectionState, VolunteerExperienceItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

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
  // Modal control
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
> = (set, get) => ({
  volunteerExperience: initialVolunteerExperienceState,
  loadVolunteerExperience: (persistedData) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: [...persistedData],
          persistedSnapshot: [...persistedData],
          isLoading: false,
          error: null,
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  addVolunteerExperienceItemWorkingCopy: (newItemData) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      const newId = `temp-${Date.now()}`;
      const newOrder = state.volunteerExperience.workingCopy.length;
      const newItem: VolunteerExperienceItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        description: newItemData.description || "", // Assuming description is a field in VolunteerExperienceItem
      };
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: [...state.volunteerExperience.workingCopy, newItem],
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  updateVolunteerExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: state.volunteerExperience.workingCopy.map(
            (item: VolunteerExperienceItem) =>
              item.id === itemId ? { ...item, ...updatedFields } : item
          ),
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  deleteVolunteerExperienceItemWorkingCopy: (itemId) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: state.volunteerExperience.workingCopy.filter(
            (item: VolunteerExperienceItem) => item.id !== itemId
          ),
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  reorderVolunteerExperienceItemsWorkingCopy: (reorderedItems) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: reorderedItems.map((item, index) => ({
            ...item,
            display_order: index,
          })),
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  revertVolunteerExperience: () =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: [...state.volunteerExperience.persistedSnapshot],
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  markVolunteerExperiencePersisted: (newPersistedData) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          persistedSnapshot: [...newPersistedData],
          workingCopy: [...newPersistedData],
          isLoading: false,
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  applyVolunteerExperienceItemSuggestion: (itemId, suggestionData) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: state.volunteerExperience.workingCopy.map(
            (item: VolunteerExperienceItem) =>
              item.id === itemId ? { ...item, ...suggestionData } : item
          ),
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  applyVolunteerExperienceSectionSuggestion: (suggestions) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          workingCopy: suggestions.map((item, index) => ({
            ...item,
            display_order: index,
          })),
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  setVolunteerExperienceLoading: (isLoading) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          isLoading,
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  setVolunteerExperienceError: (error) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          error,
          isLoading: false,
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  openVolunteerExperienceItemModal: (itemId) =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          isItemModalOpen: true,
          editingItemId: itemId || null,
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
  closeVolunteerExperienceItemModal: () =>
    set((currentStoreState: ProfileStoreState) => {
      const state = currentStoreState as unknown as ProfileStoreState &
        VolunteerExperienceSlice;
      return {
        volunteerExperience: {
          ...state.volunteerExperience,
          isItemModalOpen: false,
          editingItemId: null,
        },
      } as unknown as Partial<ProfileStoreState>;
    }),
});
