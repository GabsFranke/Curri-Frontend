import { StateCreator } from "zustand";
import type { ProfileSectionState, AwardItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Awards section
export interface AwardsSlice {
  awards: ProfileSectionState<AwardItem[]>;
  loadAwards: (persistedData: AwardItem[]) => void;
  addAwardItemWorkingCopy: (
    newItemData: Omit<AwardItem, "id" | "display_order">
  ) => void;
  updateAwardItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<AwardItem>
  ) => void;
  deleteAwardItemWorkingCopy: (itemId: string) => void;
  reorderAwardItemsWorkingCopy: (reorderedItems: AwardItem[]) => void;
  revertAwards: () => void;
  markAwardsPersisted: (newPersistedData: AwardItem[]) => void;
  applyAwardItemSuggestion: (
    itemId: string,
    suggestionData: Partial<AwardItem>
  ) => void;
  applyAwardsSectionSuggestion: (suggestions: AwardItem[]) => void;
  setAwardsLoading: (isLoading: boolean) => void;
  setAwardsError: (error: string | null) => void;
}

const initialAwardsState: ProfileSectionState<AwardItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  isDirty: false,
  isLoading: false,
  error: null,
};

export const createAwardsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  AwardsSlice
> = (set, get) => ({
  awards: initialAwardsState,
  loadAwards: (persistedData) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],
        isDirty: false,
        isLoading: false,
        error: null,
      },
    })),
  addAwardItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`;
      const newOrder = state.awards.workingCopy.length;
      const newItem: AwardItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        title: newItemData.title || "", // title is required
      };
      return {
        awards: {
          ...state.awards,
          workingCopy: [...state.awards.workingCopy, newItem],
          isDirty: true,
        },
      };
    }),
  updateAwardItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: state.awards.workingCopy.map((item: AwardItem) =>
          item.id === itemId ? { ...item, ...updatedFields } : item
        ),
        isDirty: true,
      },
    })),
  deleteAwardItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: state.awards.workingCopy.filter(
          (item: AwardItem) => item.id !== itemId
        ),
        isDirty: true,
      },
    })),
  reorderAwardItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: reorderedItems.map((item: AwardItem, index) => ({
          ...item,
          display_order: index,
        })),
        isDirty: true,
      },
    })),
  revertAwards: () =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: [...state.awards.persistedSnapshot],
        isDirty: false,
      },
    })),
  markAwardsPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],
        isDirty: false,
        isLoading: false,
      },
    })),
  applyAwardItemSuggestion: (itemId, suggestionData) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: state.awards.workingCopy.map((item: AwardItem) =>
          item.id === itemId ? { ...item, ...suggestionData } : item
        ),
        isDirty: true,
      },
    })),
  applyAwardsSectionSuggestion: (suggestions) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        workingCopy: suggestions.map((item: AwardItem, index) => ({
          ...item,
          display_order: index,
        })),
        isDirty: true,
      },
    })),
  setAwardsLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        isLoading,
      },
    })),
  setAwardsError: (error) =>
    set((state: ProfileStoreState) => ({
      awards: {
        ...state.awards,
        error,
        isLoading: false,
      },
    })),
});
