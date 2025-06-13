import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, PublicationItem } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Publications section of the profile store.
 */
export interface PublicationsSlice {
  publications: ProfileSectionState<PublicationItem[]>;
  loadPublications: (persistedData: PublicationItem[]) => void;
  addPublicationItemWorkingCopy: (
    newItemData: Omit<PublicationItem, "id" | "display_order">
  ) => void;
  updatePublicationItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<PublicationItem>
  ) => void;
  deletePublicationItemWorkingCopy: (itemId: string) => void;
  reorderPublicationItemsWorkingCopy: (
    reorderedItems: PublicationItem[]
  ) => void;
  revertPublications: () => void;
  markPublicationsPersisted: (newPersistedData: PublicationItem[]) => void;
  applyPublicationItemSuggestion: (
    itemId: string,
    suggestionData: Partial<PublicationItem>
  ) => void;
  applyPublicationsSectionSuggestion: (suggestions: PublicationItem[]) => void;
  setPublicationsLoading: (isLoading: boolean) => void;
  setPublicationsError: (error: string | null) => void;
  openPublicationItemModal: (itemId?: string) => void;
  closePublicationItemModal: () => void;
}

const initialPublicationsState: ProfileSectionState<PublicationItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],

  isLoading: false,
  error: null,
};

export const createPublicationsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  PublicationsSlice
> = (set, _get) => ({
  publications: initialPublicationsState,
  loadPublications: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = [...persistedData];
        state.publications.persistedSnapshot = [...persistedData];
        state.publications.isLoading = false;
        state.publications.error = null;
      })
    ),
  addPublicationItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = `temp-${Date.now()}`;
        const newOrder = state.publications.workingCopy.length;
        const newItem: PublicationItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          title: newItemData.title || "",
        };
        state.publications.workingCopy.push(newItem);
      })
    ),
  updatePublicationItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.publications.workingCopy[itemIndex] = {
            ...state.publications.workingCopy[itemIndex],
            ...updatedFields,
          };
        }
      })
    ),
  deletePublicationItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = state.publications.workingCopy.filter(
          (item) => item.id !== itemId
        );
      })
    ),
  reorderPublicationItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = reorderedItems.map(
          (item: PublicationItem, index) => ({
            ...item,
            display_order: index,
          })
        );
      })
    ),
  revertPublications: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = [
          ...state.publications.persistedSnapshot,
        ];
      })
    ),
  markPublicationsPersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.persistedSnapshot = [...newPersistedData];
        state.publications.workingCopy = [...newPersistedData];
        state.publications.isLoading = false;
      })
    ),
  applyPublicationItemSuggestion: (itemId, suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.publications.workingCopy[itemIndex] = {
            ...state.publications.workingCopy[itemIndex],
            ...suggestionData,
          };
        }
      })
    ),
  applyPublicationsSectionSuggestion: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = suggestions.map(
          (item: PublicationItem, index) => ({
            ...item,
            display_order: index,
          })
        );
      })
    ),
  setPublicationsLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.isLoading = isLoading;
      })
    ),
  setPublicationsError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.error = error;
        state.publications.isLoading = false;
      })
    ),
  openPublicationItemModal: (itemId?: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.isItemModalOpen = true;
        state.publications.editingItemId = itemId || null;
      })
    ),
  closePublicationItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.isItemModalOpen = false;
        state.publications.editingItemId = null;
      })
    ),
});
