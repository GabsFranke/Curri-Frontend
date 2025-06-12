import { StateCreator } from "zustand";
import { produce } from "immer";
// import { v4 as uuidv4 } from "uuid"; // Removed uuid
import {
  CertificationItem,
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
  ProfileSectionState,
} from "./types";
// import { MOCK_API_DELAY } from "../../lib/constants"; // Removed for now
import logger from "@/lib/logger";
import { ProfileStoreState } from "../profileStore"; // Import for StateCreator context

// This is the actual data structure for this section's state
type CertificationsDataState = ProfileSectionState<CertificationItem[]>;

// This interface defines what this slice adds to the global state
export interface CertificationsSlice {
  certifications: CertificationsDataState; // Nested state
  // Actions are part of the slice, but operate on the nested state
  loadCertifications: (certifications: CertificationItem[]) => void;
  addCertificationItem: (
    itemDto: CreateCertificationItemDto
  ) => CertificationItem; // Returns the new item with client-side ID
  updateCertificationItem: (
    itemId: string,
    itemDto: UpdateCertificationItemDto
  ) => void;
  deleteCertificationItem: (itemId: string) => void;
  setCertificationsWorkingCopy: (items: CertificationItem[]) => void;
  revertCertificationsChanges: () => void;
  persistCertificationsChanges: () => void;
  openCertificationItemModal: (itemId?: string | null) => void;
  closeCertificationItemModal: () => void;
}

const initialCertificationsStateData: CertificationsDataState = {
  workingCopy: [],
  persistedSnapshot: [],
  isLoading: false,
  error: null,
  isItemModalOpen: false,
  editingItemId: null,
};

export const createCertificationsSlice: StateCreator<
  ProfileStoreState, // The entire store state
  [],
  [],
  CertificationsSlice // What this slice returns
> = (set, get) => ({
  certifications: initialCertificationsStateData, // Initialize the nested state

  loadCertifications: (items) => {
    logger.info("Loading certifications into store:", items);
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = items;
        state.certifications.persistedSnapshot = JSON.parse(JSON.stringify(items));
        state.certifications.isLoading = false;
        state.certifications.error = null;
      })
    );
  },

  addCertificationItem: (itemDto) => {
    const newId = `temp-${Date.now()}`;
    const newItem: CertificationItem = {
      ...itemDto,
      id: newId,
      // Ensure display_order is set if not provided, matching other slices
      display_order: itemDto.display_order ?? (get().certifications.workingCopy?.length || 0),
    };
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy.push(newItem);
      })
    );
    logger.info("Added certification item to working copy:", newItem);
    return newItem;
  },

  updateCertificationItem: (itemId, itemDto) => {
    set(
      produce((state: ProfileStoreState) => {
        const itemIndex = state.certifications.workingCopy.findIndex(
          (item) => item.id === itemId
        );
        if (itemIndex !== -1) {
          state.certifications.workingCopy[itemIndex] = {
            ...state.certifications.workingCopy[itemIndex],
            ...itemDto,
          };
          logger.info(
            "Updated certification item in working copy:",
            state.certifications.workingCopy[itemIndex]
          );
        } else {
          logger.warn(
            "Attempted to update non-existent certification item:",
            itemId
          );
        }
      })
    );
  },

  deleteCertificationItem: (itemId) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = state.certifications.workingCopy.filter(
          (item) => item.id !== itemId
        );
      })
    );
    logger.info("Deleted certification item from working copy:", itemId);
  },

  setCertificationsWorkingCopy: (items) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = items;
      })
    );
  },

  revertCertificationsChanges: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = JSON.parse(
          JSON.stringify(state.certifications.persistedSnapshot)
        );
        state.certifications.error = null;
      })
    );
    logger.info("Reverted certification changes to persisted snapshot.");
  },

  persistCertificationsChanges: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.persistedSnapshot = JSON.parse(
          JSON.stringify(state.certifications.workingCopy)
        );
      })
    );
    logger.info("Persisted certification changes.");
  },

  openCertificationItemModal: (itemId = null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isItemModalOpen = true;
        state.certifications.editingItemId = itemId;
      })
    );
    logger.info("Opened certification item modal, editingItemId:", itemId);
  },

  closeCertificationItemModal: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isItemModalOpen = false;
        state.certifications.editingItemId = null;
      })
    );
    logger.info("Closed certification item modal.");
  },
});
