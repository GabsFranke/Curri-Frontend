import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  SkillItem,
  ImportSuggestions,
  BulkUpdateSkillsPayload,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import {
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/lib/validation/schemas/skillSchema";
import { v4 as uuidv4 } from "uuid";

/**
 * Defines the state and actions for the Skills section of the profile store.
 */
export interface SkillsSlice {
  skills: ProfileSectionState<SkillItem[]>;
  loadSkills: (serverData: SkillItem[]) => void;
  addSkillItemWorkingCopy: (
    newItemData: Omit<SkillItem, "id" | "display_order">
  ) => void;
  updateSkillItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<SkillItem>
  ) => void;
  deleteSkillItemWorkingCopy: (itemId: string) => void;
  reorderSkillItemsWorkingCopy: (reorderedItems: SkillItem[]) => void;
  saveSkillsSuccess: (savedData: SkillItem[]) => void;
  saveSkillsChanges: (
    bulkUpdateSkills: (data: BulkUpdateSkillsPayload) => Promise<SkillItem[]>
  ) => Promise<void>;
  discardSkillsChanges: () => void;
  applySkillsImportSuggestions: (
    suggestions: ImportSuggestions<SkillItem>
  ) => void;
  acceptSkillSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardSkillSuggestion: (itemId: string, type: "new" | "updated") => void;
  acceptSkillItem: (
    itemId: string,
    bulkUpdateSkills: (data: BulkUpdateSkillsPayload) => Promise<SkillItem[]>
  ) => Promise<void>;
  revertSkillItem: (
    itemId: string,
    bulkUpdateSkills: (data: BulkUpdateSkillsPayload) => Promise<SkillItem[]>
  ) => Promise<void>;
  setSkillsLoading: (isLoading: boolean) => void;
  setSkillsError: (error: string | null) => void;
  openSkillItemModal: (itemId?: string) => void;
  closeSkillItemModal: () => void;
}

const initialSkillsState: ProfileSectionState<SkillItem[]> = {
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

export const createSkillsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  SkillsSlice
> = (set, get) => ({
  skills: initialSkillsState,
  loadSkills: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.skills.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.skills.hasActiveSuggestions) {
          state.skills.workingCopy = [...serverData];
          state.skills.isDirty = false;
        }

        state.skills.isLoading = false;
        state.skills.error = null;
      })
    ),
  addSkillItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = uuidv4(); // Temporary UUID for client-side
        const newOrder = state.skills.workingCopy.length;
        const newItem: SkillItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          skill_name: newItemData.skill_name || "",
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
          state.skills.isDirty = true;
        }
      })
    ),
  deleteSkillItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.workingCopy = state.skills.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.skills.isDirty = true;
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
        state.skills.isDirty = true;
      })
    ),
  saveSkillsSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.persistedSnapshot = [...savedData];
        state.skills.workingCopy = [...savedData];
        state.skills.persistedSuggestions = null;
        state.skills.isDirty = false;
        state.skills.hasActiveSuggestions = false;
        state.skills.isLoading = false;
      })
    ),
  saveSkillsChanges: async (bulkUpdateSkills) => {
    const { skills } = get();
    let { workingCopy } = skills;
    const { persistedSnapshot, importSuggestions } = skills;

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
              display_order: state.skills.workingCopy.length,
            };
            state.skills.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.skills.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.skills.workingCopy[existingIndex] = updatedItem;
            } else {
              workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.skills.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.skills.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateSkillItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map(({ id: _id, ...rest }) => rest); // Destructure id to omit it

      const itemsToUpdate: UpdateSkillItemDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map(({ id, ...rest }) => ({ id, ...rest })); // Destructure id to avoid duplication

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdateSkills({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.skills.persistedSnapshot = [...savedData];
          state.skills.workingCopy = [...savedData];
          state.skills.importSuggestions = { newItems: [], updatedItems: [] };
          state.skills.isDirty = false;
          state.skills.hasActiveSuggestions = false;
          state.skills.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.skills.error = "Failed to save changes.";
          state.skills.isLoading = false;
        })
      );
    }
  },
  discardSkillsChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.workingCopy = [...state.skills.persistedSnapshot];
        state.skills.importSuggestions = { newItems: [], updatedItems: [] };
        state.skills.isDirty = false;
        state.skills.hasActiveSuggestions = false;
      })
    ),
  applySkillsImportSuggestions: (suggestions) =>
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

        state.skills.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.skills.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.skills.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptSkillSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.skills;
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
            state.skills.hasActiveSuggestions = false;
            state.skills.isDirty = false;
          }
        }
      })
    ),

  discardSkillSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.skills;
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
          state.skills.hasActiveSuggestions = false;
          state.skills.isDirty = false;
        } else {
          state.skills.hasActiveSuggestions = true;
        }
      })
    ),

  acceptSkillItem: async (itemId: string, bulkUpdateSkills: (data: BulkUpdateSkillsPayload) => Promise<SkillItem[]>) => {
    const { skills } = get();
    const { workingCopy, persistedSnapshot } = skills;
    
    set(
      produce((state: ProfileStoreState) => {
        state.skills.isLoading = true;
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
      
      let bulkUpdatePayload: BulkUpdateSkillsPayload;
      
      if (!originalItem) {
        // This is a new item
        const { id: _id, ...rest } = itemToAccept;
        bulkUpdatePayload = {
          itemsToCreate: [{
            skill_name: rest.skill_name,
            category: rest.category || null,
            proficiency: rest.proficiency || null,
            display_order: rest.display_order,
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
            skill_name: itemToAccept.skill_name,
            category: itemToAccept.category || null,
            proficiency: itemToAccept.proficiency || null,
            display_order: itemToAccept.display_order,
          }],
          itemIdsToDelete: [],
        };
      }

      const savedData = await bulkUpdateSkills(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.skills.persistedSnapshot = [...savedData];
          state.skills.workingCopy = [...savedData];
          state.skills.isDirty = false;
          state.skills.isLoading = false;
          state.skills.error = null;
        })
      );
    } catch (error) {
      console.error("[Skills Slice] Accept item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.skills.error = "Failed to accept changes.";
          state.skills.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },

  revertSkillItem: async (itemId: string, bulkUpdateSkills: (data: BulkUpdateSkillsPayload) => Promise<SkillItem[]>) => {
    const { skills } = get();
    const { persistedSnapshot } = skills;
    
    // Find the original item in the persisted snapshot
    const originalItem = persistedSnapshot.find((item) => item.id === itemId);
    
    if (!originalItem) {
      // If the item doesn't exist in persisted snapshot, it means it's a new item that was never saved
      // Just remove it from the working copy without any API call
      set(
        produce((state: ProfileStoreState) => {
          state.skills.workingCopy = state.skills.workingCopy.filter(
            (item) => item.id !== itemId
          );
          state.skills.isDirty = true;
        })
      );
      return;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.skills.isLoading = true;
      })
    );

    try {
      // For existing items, we need to update them back to their original state
      const bulkUpdatePayload: BulkUpdateSkillsPayload = {
        itemsToCreate: [],
        itemsToUpdate: [{
          id: originalItem.id,
          skill_name: originalItem.skill_name,
          category: originalItem.category || null,
          proficiency: originalItem.proficiency || null,
          display_order: originalItem.display_order,
        }],
        itemIdsToDelete: [],
      };

      const savedData = await bulkUpdateSkills(bulkUpdatePayload);

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data from server
          state.skills.persistedSnapshot = [...savedData];
          state.skills.workingCopy = [...savedData];
          state.skills.isDirty = false;
          state.skills.isLoading = false;
          state.skills.error = null;
        })
      );
    } catch (error) {
      console.error("[Skills Slice] Revert item failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.skills.error = "Failed to revert changes.";
          state.skills.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },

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
  openSkillItemModal: (itemId?: string) =>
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
