import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  PublicationItem,
  ImportSuggestions,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { bulkUpdatePublications } from "@/lib/apiClient";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/store/profileSlices/types";

/**
 * Defines the state and actions for the Publications section of the profile store.
 */
export interface PublicationsSlice {
  publications: ProfileSectionState<PublicationItem[]>;
  loadPublications: (serverData: PublicationItem[]) => void;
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
  savePublicationsSuccess: (savedData: PublicationItem[]) => void;
  savePublicationsChanges: () => Promise<void>;
  discardPublicationsChanges: () => void;
  applyPublicationsImportSuggestions: (
    suggestions: ImportSuggestions<PublicationItem>
  ) => void;
  acceptPublicationSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  discardPublicationSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  setPublicationsLoading: (isLoading: boolean) => void;
  setPublicationsError: (error: string | null) => void;
  openPublicationItemModal: (itemId?: string) => void;
  closePublicationItemModal: () => void;
}

const initialPublicationsState: ProfileSectionState<PublicationItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  persistedSuggestions: null, // DEPRECATED
  importSuggestions: { newItems: [], updatedItems: [] },
  isLoading: false,
  error: null,
  isDirty: false,
  hasActiveSuggestions: false,
};

export const createPublicationsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  PublicationsSlice
> = (set, get) => ({
  publications: initialPublicationsState,
  loadPublications: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.publications.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.publications.hasActiveSuggestions) {
          state.publications.workingCopy = [...serverData];
          state.publications.isDirty = false;
        }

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
          state.publications.isDirty = true;
        }
      })
    ),
  deletePublicationItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = state.publications.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.publications.isDirty = true;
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
        state.publications.isDirty = true;
      })
    ),
  savePublicationsSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.persistedSnapshot = [...savedData];
        state.publications.workingCopy = [...savedData];
        state.publications.persistedSuggestions = null;
        state.publications.isDirty = false;
        state.publications.hasActiveSuggestions = false;
        state.publications.isLoading = false;
      })
    ),
  savePublicationsChanges: async () => {
    const { publications } = get();
    const { workingCopy, persistedSnapshot } = publications;

    set(
      produce((state: ProfileStoreState) => {
        state.publications.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreatePublicationItemDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => ({
          ...rest,
          publication_date: normalizeDateForApi(rest.publication_date),
        }));

      const itemsToUpdate: UpdatePublicationItemDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({
          ...item,
          publication_date: normalizeDateForApi(item.publication_date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdatePublications({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.publications.persistedSnapshot = [...savedData];
          state.publications.workingCopy = [...savedData];
          state.publications.persistedSuggestions = null;
          state.publications.isDirty = false;
          state.publications.hasActiveSuggestions = false;
          state.publications.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.publications.error = "Failed to save changes.";
          state.publications.isLoading = false;
        })
      );
    }
  },
  discardPublicationsChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.workingCopy = [
          ...state.publications.persistedSnapshot,
        ];
        state.publications.persistedSuggestions = null;
        state.publications.isDirty = false;
        state.publications.hasActiveSuggestions = false;
      })
    ),
  applyPublicationsImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.publications.importSuggestions = suggestions;
        state.publications.hasActiveSuggestions =
          suggestions.newItems.length > 0 ||
          suggestions.updatedItems.length > 0;
        state.publications.isDirty = state.publications.hasActiveSuggestions;
      })
    ),

  acceptPublicationSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.publications;
        const suggestionList =
          type === "new"
            ? importSuggestions.newItems
            : importSuggestions.updatedItems;
        const itemToAccept = suggestionList.find((item) => item.id === itemId);

        if (itemToAccept) {
          if (type === "new") {
            workingCopy.push(itemToAccept);
          } else {
            const existingIndex = workingCopy.findIndex(
              (item) => item.id === itemToAccept.id
            );
            if (existingIndex !== -1) {
              workingCopy[existingIndex] = itemToAccept;
            } else {
              workingCopy.push(itemToAccept);
            }
          }

          if (type === "new") {
            importSuggestions.newItems = importSuggestions.newItems.filter(
              (item) => item.id !== itemId
            );
          } else {
            importSuggestions.updatedItems =
              importSuggestions.updatedItems.filter(
                (item) => item.id !== itemId
              );
          }
        }
      })
    ),

  discardPublicationSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.publications;
        if (type === "new") {
          importSuggestions.newItems = importSuggestions.newItems.filter(
            (item) => item.id !== itemId
          );
        } else {
          importSuggestions.updatedItems =
            importSuggestions.updatedItems.filter((item) => item.id !== itemId);
        }
        state.publications.hasActiveSuggestions =
          importSuggestions.newItems.length > 0 ||
          importSuggestions.updatedItems.length > 0;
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
