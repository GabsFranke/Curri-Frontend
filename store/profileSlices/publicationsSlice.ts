import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  PublicationItem,
  ImportSuggestions,
  BulkUpdatePublicationsPayload,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/lib/validation/schemas/publicationSchema";
import { v4 as uuidv4 } from "uuid";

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
  updatePublicationsHighlight: (
    itemId: string,
    highlightIndex: number,
    newHighlight: string
  ) => void;
  addPublicationsHighlight: (itemId: string, highlight: string) => void;
  removePublicationsHighlight: (itemId: string, highlightIndex: number) => void;
  addPublicationsMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  updatePublicationsMetadataField: (
    itemId: string,
    field: string,
    value: unknown
  ) => void;
  removePublicationsMetadataField: (itemId: string, field: string) => void;
  deletePublicationItemWorkingCopy: (itemId: string) => void;
  reorderPublicationItemsWorkingCopy: (
    reorderedItems: PublicationItem[]
  ) => void;
  savePublicationsSuccess: (savedData: PublicationItem[]) => void;
  savePublicationsChanges: (
    bulkUpdatePublications: (
      data: BulkUpdatePublicationsPayload
    ) => Promise<PublicationItem[]>
  ) => Promise<void>;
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
  acceptPublicationItem: (
    itemId: string,
    bulkUpdatePublications: (
      data: BulkUpdatePublicationsPayload
    ) => Promise<PublicationItem[]>
  ) => Promise<void>;
  revertPublicationItem: (
    itemId: string,
    bulkUpdatePublications: (
      data: BulkUpdatePublicationsPayload
    ) => Promise<PublicationItem[]>
  ) => Promise<void>;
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
  isItemModalOpen: false,
  editingItemId: null,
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
        const newId = uuidv4(); // Temporary UUID for client-side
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
  updatePublicationsHighlight: (itemId, highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.publications.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights[highlightIndex] = newHighlight;
              state.publications.isDirty = true;
            }
          }
        }
      })
    ),
  addPublicationsHighlight: (itemId, highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.publications.workingCopy[itemIndex];
          if (!item.highlights) {
            item.highlights = [];
          }
          if (Array.isArray(item.highlights)) {
            item.highlights.push(highlight);
            state.publications.isDirty = true;
          }
        }
      })
    ),
  removePublicationsHighlight: (itemId, highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.publications.workingCopy[itemIndex];
          if (item.highlights && Array.isArray(item.highlights)) {
            if (highlightIndex >= 0 && highlightIndex < item.highlights.length) {
              item.highlights.splice(highlightIndex, 1);
              state.publications.isDirty = true;
            }
          }
        }
      })
    ),
  addPublicationsMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.publications.workingCopy[itemIndex];
          if (!item.metadata) {
            item.metadata = {};
          }
          if (typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.publications.isDirty = true;
          }
        }
      })
    ),
  updatePublicationsMetadataField: (itemId, field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.publications.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            (item.metadata as Record<string, unknown>)[field] = value;
            state.publications.isDirty = true;
          }
        }
      })
    ),
  removePublicationsMetadataField: (itemId, field) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.publications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          const item = state.publications.workingCopy[itemIndex];
          if (item.metadata && typeof item.metadata === 'object' && item.metadata !== null) {
            delete (item.metadata as Record<string, unknown>)[field];
            state.publications.isDirty = true;
          }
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
  savePublicationsChanges: async (bulkUpdatePublications) => {
    const { publications } = get();
    let { workingCopy } = publications;
    const { persistedSnapshot, importSuggestions } = publications;

    // Auto-accept any remaining import suggestions before saving
    if (
      importSuggestions.newItems.length > 0 ||
      importSuggestions.updatedItems.length > 0
    ) {
      set(
        produce((state: ProfileStoreState) => {
          // Auto-accept new items
          importSuggestions.newItems.forEach((newItem) => {
            const itemWithId = {
              ...newItem,
              id: newItem.id || uuidv4(),
              display_order: state.publications.workingCopy.length,
            };
            state.publications.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.publications.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.publications.workingCopy[existingIndex] = updatedItem;
            } else {
              state.publications.workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.publications.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.publications.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreatePublicationItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map(({ id: _id, ...rest }) => ({
          // Destructure id to omit it
          ...rest,
          publication_date: normalizeDateForApi(rest.publication_date),
        }));

      const itemsToUpdate: UpdatePublicationItemDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map(({ id, ...rest }) => ({
          // Destructure id to avoid duplication
          id,
          ...rest,
          publication_date: normalizeDateForApi(rest.publication_date),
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
          state.publications.importSuggestions = {
            newItems: [],
            updatedItems: [],
          };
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
        state.publications.importSuggestions = {
          newItems: [],
          updatedItems: [],
        };
        state.publications.isDirty = false;
        state.publications.hasActiveSuggestions = false;
      })
    ),
  applyPublicationsImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        // Store suggestions for UI display (showing what was imported)
        // Don't auto-accept into working copy yet - wait for save or manual acceptance
        const newItemsWithIds = suggestions.newItems.map((item) => ({
          ...item,
          id: item.id || uuidv4(),
        }));

        const updatedItemsWithIds = suggestions.updatedItems.map((item) => ({
          ...item,
          id: item.id || uuidv4(),
        }));

        state.publications.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.publications.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.publications.isDirty = true; // Mark as dirty since we have pending suggestions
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
            // Ensure new items have IDs when moved to working copy
            const itemWithId = {
              ...itemToAccept,
              id: itemToAccept.id || uuidv4(),
              display_order: workingCopy.length,
            };
            workingCopy.push(itemWithId);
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

          // Auto-reset section-level controls when all suggestions handled
          if (
            importSuggestions.newItems.length === 0 &&
            importSuggestions.updatedItems.length === 0
          ) {
            state.publications.hasActiveSuggestions = false;
            state.publications.isDirty = false;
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

        // Auto-reset section-level controls when all suggestions handled
        if (
          importSuggestions.newItems.length === 0 &&
          importSuggestions.updatedItems.length === 0
        ) {
          state.publications.hasActiveSuggestions = false;
          state.publications.isDirty = false;
        } else {
          state.publications.hasActiveSuggestions = true;
        }
      })
    ),
  acceptPublicationItem: async (itemId: string, bulkUpdatePublications: (data: BulkUpdatePublicationsPayload) => Promise<PublicationItem[]>) => {
    const { publications } = get();
    const { workingCopy, persistedSnapshot } = publications;
    
    set(
      produce((state: ProfileStoreState) => {
        state.publications.isLoading = true;
      })
    );

    try {
      // Find the item in working copy
      const itemToAccept = workingCopy.find((item) => item.id === itemId);
      if (!itemToAccept) {
        throw new Error(`Item with id ${itemId} not found in working copy`);
      }

      // Check if this is a new item (doesn't exist in persisted snapshot) or an update
      const originalItem = persistedSnapshot.find((p) => p.id === itemId);
      
      let bulkUpdatePayload: BulkUpdatePublicationsPayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        bulkUpdatePayload = {
          itemsToCreate: [{
            title: rest.title,
            publisher: rest.publisher || null,
            publication_date: normalizeDateForApi(rest.publication_date) || null,
            url: rest.url || null,
            description: rest.description || null,
            highlights: rest.highlights || null,
            metadata: rest.metadata || null,
          }],
          itemsToUpdate: [],
          itemIdsToDelete: [],
        };
      } else {
        // This is an updated item
        bulkUpdatePayload = {
          itemsToCreate: [],
          itemsToUpdate: [{
            id: itemToAccept.id,
            title: itemToAccept.title,
            publisher: itemToAccept.publisher || null,
            publication_date: normalizeDateForApi(itemToAccept.publication_date) || null,
            url: itemToAccept.url || null,
            description: itemToAccept.description || null,
            display_order: itemToAccept.display_order,
            highlights: itemToAccept.highlights || null,
            metadata: itemToAccept.metadata || null,
          }],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdatePublications(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.publications.persistedSnapshot = [...savedData];
          state.publications.workingCopy = [...savedData];
          state.publications.isDirty = false;
          state.publications.isLoading = false;
          state.publications.error = null;
        })
      );
    } catch (error) {
      console.error("[Publications Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.publications.error = "Failed to accept changes.";
          state.publications.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertPublicationItem: async (itemId: string, bulkUpdatePublications: (data: BulkUpdatePublicationsPayload) => Promise<PublicationItem[]>) => {
    const { publications } = get();
    const { persistedSnapshot } = publications;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.publications.workingCopy = state.publications.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.publications.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.publications.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdatePublicationsPayload = {
        itemsToCreate: [],
        itemsToUpdate: [{
          id: originalItem.id,
          title: originalItem.title,
          publisher: originalItem.publisher || null,
          publication_date: normalizeDateForApi(originalItem.publication_date) || null,
          url: originalItem.url || null,
          description: originalItem.description || null,
          display_order: originalItem.display_order,
          highlights: originalItem.highlights || null,
          metadata: originalItem.metadata || null,
        }],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdatePublications(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.publications.persistedSnapshot = [...savedData];
          state.publications.workingCopy = [...savedData];
          state.publications.isDirty = false;
          state.publications.isLoading = false;
          state.publications.error = null;
        })
      );
    } catch (error) {
      console.error("[Publications Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.publications.error = "Failed to revert changes.";
          state.publications.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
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
