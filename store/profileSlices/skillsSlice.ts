import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  SkillItem,
  ImportSuggestions,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { bulkUpdateSkills } from "@/lib/apiClient";
import {
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/store/profileSlices/types";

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
  saveSkillsChanges: () => Promise<void>;
  discardSkillsChanges: () => void;
  applySkillsImportSuggestions: (
    suggestions: ImportSuggestions<SkillItem>
  ) => void;
  acceptSkillSuggestion: (itemId: string, type: "new" | "updated") => void;
  discardSkillSuggestion: (itemId: string, type: "new" | "updated") => void;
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
        const newId = `temp-${Date.now()}`;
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
  saveSkillsChanges: async () => {
    const { skills } = get();
    const { workingCopy, persistedSnapshot } = skills;

    set(
      produce((state: ProfileStoreState) => {
        state.skills.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateSkillItemDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => rest);

      const itemsToUpdate: UpdateSkillItemDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map(({ id, ...rest }) => ({ id, ...rest }));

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
          state.skills.persistedSuggestions = null;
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
        state.skills.persistedSuggestions = null;
        state.skills.isDirty = false;
        state.skills.hasActiveSuggestions = false;
      })
    ),
  applySkillsImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skills.importSuggestions = suggestions;
        state.skills.hasActiveSuggestions =
          suggestions.newItems.length > 0 ||
          suggestions.updatedItems.length > 0;
        state.skills.isDirty = state.skills.hasActiveSuggestions;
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
        state.skills.hasActiveSuggestions =
          importSuggestions.newItems.length > 0 ||
          importSuggestions.updatedItems.length > 0;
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
