import { StateCreator } from "zustand";
import type { ProfileSectionState, SkillItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Skills section
export interface SkillsSlice {
  skills: ProfileSectionState<SkillItem[]>;
  loadSkills: (persistedData: SkillItem[]) => void;
  addSkillItemWorkingCopy: (
    newItemData: Omit<SkillItem, "id" | "display_order">
  ) => void;
  updateSkillItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<SkillItem>
  ) => void;
  deleteSkillItemWorkingCopy: (itemId: string) => void;
  reorderSkillItemsWorkingCopy: (reorderedItems: SkillItem[]) => void;
  revertSkills: () => void;
  markSkillsPersisted: (newPersistedData: SkillItem[]) => void;
  // Note: Skills might not have complex item-specific suggestions or full section suggestions from AI
  // For now, omitting applySkillItemSuggestion and applySkillsSectionSuggestion
  // They can be added if the use case arises.
  setSkillsLoading: (isLoading: boolean) => void;
  setSkillsError: (error: string | null) => void;
  openSkillItemModal: (itemId?: string) => void;
  closeSkillItemModal: () => void;
}

const initialSkillsState: ProfileSectionState<SkillItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],

  isLoading: false,
  error: null,
  isItemModalOpen: false,
  editingItemId: null,
};

export const createSkillsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  SkillsSlice
> = (set, get) => ({
  skills: initialSkillsState,
  loadSkills: (persistedData) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],

        isLoading: false,
        error: null,
      },
    })),
  addSkillItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`;
      const newOrder = state.skills.workingCopy.length;
      const newItem: SkillItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        skillName: newItemData.skillName || "", // skillName is required
      };
      return {
        skills: {
          ...state.skills,
          workingCopy: [...state.skills.workingCopy, newItem],
        },
      };
    }),
  updateSkillItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        workingCopy: state.skills.workingCopy.map((item: SkillItem) =>
          item.id === itemId ? { ...item, ...updatedFields } : item
        ),
      },
    })),
  deleteSkillItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        workingCopy: state.skills.workingCopy.filter(
          (item: SkillItem) => item.id !== itemId
        ),
      },
    })),
  reorderSkillItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        workingCopy: reorderedItems.map((item: SkillItem, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  revertSkills: () =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        workingCopy: [...state.skills.persistedSnapshot],
      },
    })),
  markSkillsPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],

        isLoading: false,
      },
    })),
  setSkillsLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        isLoading,
      },
    })),
  setSkillsError: (error) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        error,
        isLoading: false,
      },
    })),
  openSkillItemModal: (itemId) =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        isItemModalOpen: true,
        editingItemId: itemId || null,
      },
    })),
  closeSkillItemModal: () =>
    set((state: ProfileStoreState) => ({
      skills: {
        ...state.skills,
        isItemModalOpen: false,
        editingItemId: null,
      },
    })),
});
