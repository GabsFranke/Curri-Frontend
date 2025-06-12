import { StateCreator } from "zustand";
import type { ProfileSectionState, PublicationItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Publications section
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
  openPublicationItemModal: (itemId?: string) => void; // itemId is optional for new items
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
> = (set, get) => ({
  publications: initialPublicationsState,
  loadPublications: (persistedData) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],

        isLoading: false,
        error: null,
      },
    })),
  addPublicationItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`;
      const newOrder = state.publications.workingCopy.length;
      const newItem: PublicationItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        title: newItemData.title || "", // title is required
      };
      return {
        publications: {
          ...state.publications,
          workingCopy: [...state.publications.workingCopy, newItem],
        },
      };
    }),
  updatePublicationItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: state.publications.workingCopy.map(
          (item: PublicationItem) =>
            item.id === itemId ? { ...item, ...updatedFields } : item
        ),
      },
    })),
  deletePublicationItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: state.publications.workingCopy.filter(
          (item: PublicationItem) => item.id !== itemId
        ),
      },
    })),
  reorderPublicationItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: reorderedItems.map((item: PublicationItem, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  revertPublications: () =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: [...state.publications.persistedSnapshot],
      },
    })),
  markPublicationsPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],

        isLoading: false,
      },
    })),
  applyPublicationItemSuggestion: (itemId, suggestionData) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: state.publications.workingCopy.map(
          (item: PublicationItem) =>
            item.id === itemId ? { ...item, ...suggestionData } : item
        ),
      },
    })),
  applyPublicationsSectionSuggestion: (suggestions) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        workingCopy: suggestions.map((item: PublicationItem, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  setPublicationsLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        isLoading,
      },
    })),
  setPublicationsError: (error) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        error,
        isLoading: false,
      },
    })),
  openPublicationItemModal: (itemId?: string) =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        isItemModalOpen: true,
        editingItemId: itemId || null,
      },
    })),
  closePublicationItemModal: () =>
    set((state: ProfileStoreState) => ({
      publications: {
        ...state.publications,
        isItemModalOpen: false,
        editingItemId: null,
      },
    })),
});
