import { StateCreator } from "zustand";
import { produce } from "immer";
import { ProfileSectionState, AwardItem } from "./types";
import { ProfileStoreState } from "../profileStore";
import { bulkUpdateAwards } from "@/lib/apiClient";
import { normalizeDateForApi } from "@/lib/utils";
import { CreateAwardDto, UpdateAwardDto } from "@/store/profileSlices/types";

type AwardsDataState = ProfileSectionState<AwardItem[]>;

export interface AwardsSlice {
  awards: AwardsDataState;
  loadAwards: (serverData: AwardItem[]) => void;
  setAwardsLoading: (isLoading: boolean) => void;
  setAwardsError: (error: string | null) => void;
  saveAwardsSuccess: (savedData: AwardItem[]) => void;
  saveAwardsChanges: () => Promise<void>;
  discardAwardsChanges: () => void;
  applyAwardsSuggestion: (suggestions: AwardItem[]) => void;
  openAwardItemModal: (itemId?: string | null) => void;
  closeAwardItemModal: () => void;
}

const initialAwardsDataState: AwardsDataState = {
  workingCopy: [],
  persistedSnapshot: [],
  persistedSuggestions: null,
  isLoading: false,
  error: null,
  isItemModalOpen: false,
  editingItemId: null,
  isDirty: false,
  hasActiveSuggestions: false,
};

export const createAwardsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  AwardsSlice
> = (set, get) => ({
  awards: initialAwardsDataState,

  loadAwards: (serverData) => {
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.awards.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.awards.hasActiveSuggestions) {
          state.awards.workingCopy = [...serverData];
          state.awards.isDirty = false;
        }

        state.awards.isLoading = false;
        state.awards.error = null;
      })
    );
  },

  setAwardsLoading: (isLoading) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = isLoading;
      })
    );
  },

  setAwardsError: (error) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.error = error;
        state.awards.isLoading = false;
      })
    );
  },

  saveAwardsSuccess: (savedData) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.persistedSnapshot = [...savedData];
        state.awards.workingCopy = [...savedData];
        state.awards.persistedSuggestions = null;
        state.awards.isDirty = false;
        state.awards.hasActiveSuggestions = false;
        state.awards.isLoading = false;
      })
    );
  },

  saveAwardsChanges: async () => {
    const { awards } = get();
    const { workingCopy, persistedSnapshot } = awards;

    set(
      produce((state: ProfileStoreState) => {
        state.awards.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateAwardDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => ({
          ...rest,
          date: normalizeDateForApi(rest.date),
        }));

      const itemsToUpdate: UpdateAwardDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({
          ...item,
          date: normalizeDateForApi(item.date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdateAwards({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.awards.persistedSnapshot = [...savedData];
          state.awards.workingCopy = [...savedData];
          state.awards.persistedSuggestions = null;
          state.awards.isDirty = false;
          state.awards.hasActiveSuggestions = false;
          state.awards.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.awards.error = "Failed to save changes.";
          state.awards.isLoading = false;
        })
      );
    }
  },

  discardAwardsChanges: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = [...state.awards.persistedSnapshot];
        state.awards.persistedSuggestions = null;
        state.awards.isDirty = false;
        state.awards.hasActiveSuggestions = false;
      })
    );
  },

  applyAwardsSuggestion: (suggestions) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.persistedSuggestions = suggestions.map((item, index) => ({
          ...item,
          id: `suggestion-${Date.now()}-${index}`,
          display_order: index,
        }));
        state.awards.workingCopy = [...state.awards.persistedSuggestions];
        state.awards.isDirty = true;
        state.awards.hasActiveSuggestions = true;
      })
    );
  },

  openAwardItemModal: (itemId?: string | null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = true;
        state.awards.editingItemId = itemId || null;
        state.awards.error = null;
      })
    );
  },

  closeAwardItemModal: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = false;
        state.awards.editingItemId = null;
      })
    );
  },
});
