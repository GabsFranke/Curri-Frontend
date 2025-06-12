import { StateCreator } from "zustand";
import { produce } from "immer";
import {
  ProfileSectionState,
  AwardItem,
  // CreateAwardDto and UpdateAwardDto are for form/component use,
  // slice actions now expect full AwardItem from API responses
} from "./types";
import logger from "@/lib/logger";
import { ProfileStoreState } from "../profileStore";

type AwardsDataState = ProfileSectionState<AwardItem[]>;

export interface AwardsSlice {
  awards: AwardsDataState;
  loadAwards: (items: AwardItem[]) => void;
  setAwardsLoading: (isLoading: boolean) => void;
  setAwardsError: (error: string | null) => void;
  addAward: (newAward: AwardItem) => void; // Expects the full AwardItem from API
  updateAward: (updatedAward: AwardItem) => void; // Expects the full AwardItem from API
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
    logger.info("Loading awards into store:", items);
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
        // Ensure display_order is handled if API doesn't guarantee it or for optimistic updates
        // For now, assuming newAward from API includes a valid display_order
        const exists = state.awards.workingCopy.find(
          (item) => item.id === newAward.id
        );
        if (!exists) {
          state.awards.workingCopy.push(newAward);
        } else {
          // If somehow it exists (e.g. rapid double submit before UI disable), update it
          const itemIndex = state.awards.workingCopy.findIndex(
            (item) => item.id === newAward.id
          );
          state.awards.workingCopy[itemIndex] = newAward;
          logger.warn(
            "addAward: item already existed, updated instead.",
            newAward.id
          );
        }
        state.awards.isLoading = false;
        state.awards.error = null;
      })
    );
    get().markAwardsAsPersisted();
    logger.info("Added/Updated award item in store and persisted:", newAward);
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
          // If item to update is not found, it might be a new item or an error.
          // For robustness, one might add it, or log an error.
          // Adding it might be unexpected if the intent was purely an update.
          logger.warn(
            "updateAward: item not found in workingCopy. Adding it instead.",
            updatedAward.id
          );
          state.awards.workingCopy.push(updatedAward); // Or handle as an error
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
    logger.info("Deleted award item from store and persisted:", itemId);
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
    logger.info("Awards working copy has been persisted to snapshot.");
  },

  openAwardItemModal: (itemId = null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = true;
        state.awards.editingItemId = itemId;
        state.awards.error = null;
      })
    );
    logger.info("Opened award item modal, editingItemId:", itemId);
  },

  closeAwardItemModal: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.awards.isItemModalOpen = false;
        state.awards.editingItemId = null;
      })
    );
    logger.info("Closed award item modal.");
  },
});
