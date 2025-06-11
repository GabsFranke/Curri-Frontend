import { StateCreator } from "zustand";
import type { ProfileSectionState, EducationItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Education section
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
  // Modal control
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
> = (set, get) => ({
  education: initialEducationState,
  loadEducation: (persistedData) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],

        isLoading: false,
        error: null,
      },
    })),
  addEducationItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`; // Temporary ID for client-side
      const newOrder = state.education.workingCopy.length;
      const newItem: EducationItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        // Ensure all required fields from EducationItem are present
        // For example, institution_name is required.
        institution_name: newItemData.institution_name || "",
      };
      return {
        education: {
          ...state.education,
          workingCopy: [...state.education.workingCopy, newItem],
        },
      };
    }),
  updateEducationItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: state.education.workingCopy.map((item: EducationItem) =>
          item.id === itemId ? { ...item, ...updatedFields } : item
        ),
      },
    })),
  deleteEducationItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: state.education.workingCopy.filter(
          (item: EducationItem) => item.id !== itemId
        ),
      },
    })),
  reorderEducationItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: reorderedItems.map((item: EducationItem, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  revertEducation: () =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: [...state.education.persistedSnapshot],
      },
    })),
  markEducationPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],

        isLoading: false,
      },
    })),
  applyEducationItemSuggestion: (itemId, suggestionData) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: state.education.workingCopy.map((item: EducationItem) =>
          item.id === itemId ? { ...item, ...suggestionData } : item
        ),
      },
    })),
  applyEducationSectionSuggestion: (suggestions) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        workingCopy: suggestions.map((item: EducationItem, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  setEducationLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        isLoading,
      },
    })),
  setEducationError: (error) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        error,
        isLoading: false,
      },
    })),
  // Modal control implementations
  openEducationItemModal: (itemId) =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        isItemModalOpen: true,
        editingItemId: itemId || null,
      },
    })),
  closeEducationItemModal: () =>
    set((state: ProfileStoreState) => ({
      education: {
        ...state.education,
        isItemModalOpen: false,
        editingItemId: null,
      },
    })),
});
