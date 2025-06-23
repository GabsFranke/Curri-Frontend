import { StateCreator } from "zustand";
import { produce } from "immer";
import type {
  ProfileSectionState,
  VolunteerExperienceItem,
  ImportSuggestions,
} from "./types";
import type { ProfileStoreState } from "../profileStore";
import { bulkUpdateVolunteerExperience } from "@/lib/apiClient";
import { normalizeDateForApi } from "@/lib/utils";
import {
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/store/profileSlices/types";

/**
 * Defines the state and actions for the Volunteer Experience section of the profile store.
 */
export interface VolunteerExperienceSlice {
  volunteerExperience: ProfileSectionState<VolunteerExperienceItem[]>;
  loadVolunteerExperience: (serverData: VolunteerExperienceItem[]) => void;
  addVolunteerExperienceItemWorkingCopy: (
    newItemData: Omit<VolunteerExperienceItem, "id" | "display_order">
  ) => void;
  updateVolunteerExperienceItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<VolunteerExperienceItem>
  ) => void;
  deleteVolunteerExperienceItemWorkingCopy: (itemId: string) => void;
  reorderVolunteerExperienceItemsWorkingCopy: (
    reorderedItems: VolunteerExperienceItem[]
  ) => void;
  saveVolunteerExperienceSuccess: (
    savedData: VolunteerExperienceItem[]
  ) => void;
  discardVolunteerExperienceChanges: () => void;
  saveVolunteerExperienceChanges: () => Promise<void>;
  applyVolunteerExperienceImportSuggestions: (
    suggestions: ImportSuggestions<VolunteerExperienceItem>
  ) => void;
  acceptVolunteerExperienceSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  discardVolunteerExperienceSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  setVolunteerExperienceLoading: (isLoading: boolean) => void;
  setVolunteerExperienceError: (error: string | null) => void;
  openVolunteerExperienceItemModal: (itemId?: string) => void;
  closeVolunteerExperienceItemModal: () => void;
}

const initialVolunteerExperienceState: ProfileSectionState<
  VolunteerExperienceItem[]
> = {
  workingCopy: [],
  persistedSnapshot: [],
  persistedSuggestions: null, // DEPRECATED
  importSuggestions: { newItems: [], updatedItems: [] },
  isItemModalOpen: false,
  editingItemId: null,
  isLoading: false,
  error: null,
  isDirty: false,
  hasActiveSuggestions: false,
};

export const createVolunteerExperienceSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  VolunteerExperienceSlice
> = (set, get) => ({
  volunteerExperience: initialVolunteerExperienceState,
  loadVolunteerExperience: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.volunteerExperience.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.volunteerExperience.hasActiveSuggestions) {
          state.volunteerExperience.workingCopy = [...serverData];
          state.volunteerExperience.isDirty = false;
        }

        state.volunteerExperience.isLoading = false;
        state.volunteerExperience.error = null;
      })
    ),
  addVolunteerExperienceItemWorkingCopy: (newItemData) =>
    set(
      produce((state: ProfileStoreState) => {
        const newId = `temp-${Date.now()}`;
        const newOrder = state.volunteerExperience.workingCopy.length;
        const newItem: VolunteerExperienceItem = {
          ...newItemData,
          id: newId,
          display_order: newOrder,
          description: newItemData.description || "",
        };
        state.volunteerExperience.workingCopy.push(newItem);
      })
    ),
  updateVolunteerExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.volunteerExperience.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.volunteerExperience.workingCopy[itemIndex] = {
            ...state.volunteerExperience.workingCopy[itemIndex],
            ...updatedFields,
          };
          state.volunteerExperience.isDirty = true;
        }
      })
    ),
  deleteVolunteerExperienceItemWorkingCopy: (itemId) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy =
          state.volunteerExperience.workingCopy.filter(
            (item) => item.id !== itemId
          );
        state.volunteerExperience.isDirty = true;
      })
    ),
  reorderVolunteerExperienceItemsWorkingCopy: (reorderedItems) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = reorderedItems.map(
          (item, index) => ({
            ...item,
            display_order: index,
          })
        );
        state.volunteerExperience.isDirty = true;
      })
    ),
  saveVolunteerExperienceSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.persistedSnapshot = [...savedData];
        state.volunteerExperience.workingCopy = [...savedData];
        state.volunteerExperience.persistedSuggestions = null;
        state.volunteerExperience.isDirty = false;
        state.volunteerExperience.hasActiveSuggestions = false;
        state.volunteerExperience.isLoading = false;
      })
    ),
  discardVolunteerExperienceChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.workingCopy = [
          ...state.volunteerExperience.persistedSnapshot,
        ];
        state.volunteerExperience.persistedSuggestions = null;
        state.volunteerExperience.isDirty = false;
        state.volunteerExperience.hasActiveSuggestions = false;
      })
    ),
  saveVolunteerExperienceChanges: async () => {
    const { volunteerExperience } = get();
    const { workingCopy, persistedSnapshot } = volunteerExperience;

    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateVolunteerExperienceItemDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => ({
          ...rest,
          start_date: normalizeDateForApi(rest.start_date),
          end_date: normalizeDateForApi(rest.end_date),
        }));

      const itemsToUpdate: UpdateVolunteerExperienceItemDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({
          ...item,
          start_date: normalizeDateForApi(item.start_date),
          end_date: normalizeDateForApi(item.end_date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdateVolunteerExperience({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.persistedSnapshot = [...savedData];
          state.volunteerExperience.workingCopy = [...savedData];
          state.volunteerExperience.persistedSuggestions = null;
          state.volunteerExperience.isDirty = false;
          state.volunteerExperience.hasActiveSuggestions = false;
          state.volunteerExperience.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.volunteerExperience.error = "Failed to save changes.";
          state.volunteerExperience.isLoading = false;
        })
      );
    }
  },
  applyVolunteerExperienceImportSuggestions: (suggestions) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.importSuggestions = suggestions;
        state.volunteerExperience.hasActiveSuggestions =
          suggestions.newItems.length > 0 ||
          suggestions.updatedItems.length > 0;
        state.volunteerExperience.isDirty =
          state.volunteerExperience.hasActiveSuggestions;
      })
    ),

  acceptVolunteerExperienceSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.volunteerExperience;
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

  discardVolunteerExperienceSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.volunteerExperience;
        if (type === "new") {
          importSuggestions.newItems = importSuggestions.newItems.filter(
            (item) => item.id !== itemId
          );
        } else {
          importSuggestions.updatedItems =
            importSuggestions.updatedItems.filter((item) => item.id !== itemId);
        }
        state.volunteerExperience.hasActiveSuggestions =
          importSuggestions.newItems.length > 0 ||
          importSuggestions.updatedItems.length > 0;
      })
    ),
  setVolunteerExperienceLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isLoading = isLoading;
      })
    ),
  setVolunteerExperienceError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.error = error;
        state.volunteerExperience.isLoading = false;
      })
    ),
  openVolunteerExperienceItemModal: (itemId?: string) =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isItemModalOpen = true;
        state.volunteerExperience.editingItemId = itemId || null;
      })
    ),
  closeVolunteerExperienceItemModal: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.volunteerExperience.isItemModalOpen = false;
        state.volunteerExperience.editingItemId = null;
      })
    ),
});
