import { StateCreator } from "zustand";
import type { ProfileSectionState, ExperienceItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Experience section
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
  // Modal control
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
> = (set, get) => ({
  experience: initialExperienceState,
  loadExperience: (persistedData) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],

        isLoading: false,
        error: null,
      },
    })),
  addExperienceItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`; // Temporary ID for client-side
      const newOrder = state.experience.workingCopy.length;
      const newItem: ExperienceItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        // Ensure all required fields from ExperienceItem are present,
        // description is now required in types.ts based on original store
        description: newItemData.description || "",
      };
      return {
        experience: {
          ...state.experience,
          workingCopy: [...state.experience.workingCopy, newItem],
        },
      };
    }),
  updateExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        workingCopy: state.experience.workingCopy.map((item: ExperienceItem) =>
          item.id === itemId ? { ...item, ...updatedFields } : item
        ),
      },
    })),
  deleteExperienceItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        workingCopy: state.experience.workingCopy.filter(
          (item: ExperienceItem) => item.id !== itemId
        ),
      },
    })),
  reorderExperienceItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        // Ensure display_order is updated based on the new array order
        workingCopy: reorderedItems.map((item, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  revertExperience: () =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        workingCopy: [...state.experience.persistedSnapshot],
      },
    })),
  markExperiencePersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData], // Sync working copy

        isLoading: false,
      },
    })),
  applyExperienceItemSuggestion: (itemId, suggestionData) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        workingCopy: state.experience.workingCopy.map((item: ExperienceItem) =>
          item.id === itemId ? { ...item, ...suggestionData } : item
        ),
      },
    })),
  applyExperienceSectionSuggestion: (suggestions) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        workingCopy: suggestions.map((item, index) => ({
          ...item,
          display_order: index, // Ensure display_order is set
        })),
      },
    })),
  setExperienceLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        isLoading,
      },
    })),
  setExperienceError: (error) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        error,
        isLoading: false,
      },
    })),
  // Modal control implementations
  openExperienceItemModal: (itemId) =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        isItemModalOpen: true,
        editingItemId: itemId || null,
      },
    })),
  closeExperienceItemModal: () =>
    set((state: ProfileStoreState) => ({
      experience: {
        ...state.experience,
        isItemModalOpen: false,
        editingItemId: null,
      },
    })),
});
