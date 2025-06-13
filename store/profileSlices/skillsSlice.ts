import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, SkillItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Skills section of the profile store.
 */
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
> = (set, _get) => ({
  skills: initialSkillsState,
  loadSkills: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.workingCopy = [...persistedData];
        state.skills.persistedSnapshot = [...persistedData];
        state.skills.isLoading = false;
        state.skills.error = null;
      })
    ),
  addSkillItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = `temp-${Date.now()}`;
        const newOrder = state.skills.workingCopy.length;
        const newItem: SkillItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          skillName: newItemData.skillName || "",
        };
        state.skills.workingCopy.push(newItem);
      })
    ),
  updateSkillItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.skills.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.skills.workingCopy[itemIndex] = {
            ...state.skills.workingCopy[itemIndex],
            ...updatedFields,
          };
        }
      })
    ),
  deleteSkillItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.workingCopy = state.skills.workingCopy.filter(
          (item) => item.id !== itemId
        );
      })
    ),
  reorderSkillItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.workingCopy = reorderedItems.map(
          (item: SkillItem, index) => ({
            ...item,
            display_order: index,
          })
        );
      })
    ),
  revertSkills: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.workingCopy = [...state.skills.persistedSnapshot];
      })
    ),
  markSkillsPersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.persistedSnapshot = [...newPersistedData];
        state.skills.workingCopy = [...newPersistedData];
        state.skills.isLoading = false;
      })
    ),
  setSkillsLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.isLoading = isLoading;
      })
    ),
  setSkillsError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.error = error;
        state.skills.isLoading = false;
      })
    ),
  openSkillItemModal: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.isItemModalOpen = true;
        state.skills.editingItemId = itemId || null;
      })
    ),
  closeSkillItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.isItemModalOpen = false;
        state.skills.editingItemId = null;
      })
    ),
});
