import { StateCreator } from "zustand";
import { produce } from "immer";
import { ProfileSectionState, AwardItem } from "./types";
import logger from "@/lib/logger";
import { ProfileStoreState } from "../profileStore";

type AwardsDataState = ProfileSectionState<AwardItem[]>;

export interface AwardsSlice {
  awards: AwardsDataState;
  loadAwards: (items: AwardItem[]) => void;
  setAwardsLoading: (isLoading: boolean) => void;
  setAwardsError: (error: string | null) => void;
  addAward: (newAward: AwardItem) => void;
  updateAward: (updatedAward: AwardItem) => void;
  deleteAward: (itemId: string) => void;
  setAwardsWorkingCopy: (items: AwardItem[]) => void;
  markAwardsAsPersisted: () => void;
  openAwardItemModal: (itemId?: string | null) => void;
  closeAwardItemModal: () => void;
}

const initialAwardsDataState: AwardsDataState = {
  workingCopy: [],
  persistedSnapshot: [],
  isLoading: false,
  error: null,
  isItemModalOpen: false,
  editingItemId: null,
};

export const createAwardsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  AwardsSlice
> = (set, get) => ({
  awards: initialAwardsDataState,

  loadAwards: (items) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = items;
        state.awards.persistedSnapshot = JSON.parse(JSON.stringify(items));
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

  addAward: (newAward: AwardItem) => {
    set(
      produce((state: ProfileStoreState) => {
        const exists = state.awards.workingCopy.find(
          (item) => item.id === newAward.id
        );
        if (!exists) {
          state.awards.workingCopy.push(newAward);
        } else {
          const itemIndex = state.awards.workingCopy.findIndex(
            (item) => item.id === newAward.id
          );
          state.awards.workingCopy[itemIndex] = newAward;
        }
        state.awards.isLoading = false;
        state.awards.error = null;
      })
    );
    get().markAwardsAsPersisted();
  },

  updateAward: (updatedAward: AwardItem) => {
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.awards.workingCopy.findIndex(
          (item) => item.id === updatedAward.id
        );
        if (itemIndex !== -1) {
          state.awards.workingCopy[itemIndex] = updatedAward;
          logger.info("Updated award item in store:", updatedAward);
        } else {
          state.awards.workingCopy.push(updatedAward);
        }
        state.awards.isLoading = false;
        state.awards.error = null;
      })
    );
    get().markAwardsAsPersisted();
  },

  deleteAward: (itemId: string) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = state.awards.workingCopy.filter(
          (item) => item.id !== itemId
        );
        state.awards.isLoading = false;
        state.awards.error = null;
      })
    );
    get().markAwardsAsPersisted();
  },

  setAwardsWorkingCopy: (items: AwardItem[]) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.workingCopy = items;
      })
    );
  },

  markAwardsAsPersisted: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.persistedSnapshot = JSON.parse(
          JSON.stringify(state.awards.workingCopy)
        );
      })
    );
  },

  openAwardItemModal: (itemId = null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = true;
        state.awards.editingItemId = itemId;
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
