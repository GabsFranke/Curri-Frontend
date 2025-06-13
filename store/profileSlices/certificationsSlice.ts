import { StateCreator } from "zustand";
import { produce } from "immer";
import {
  CertificationItem,
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
  ProfileSectionState,
} from "./types";
import logger from "@/lib/logger";
import { ProfileStoreState } from "../profileStore";

type CertificationsDataState = ProfileSectionState<CertificationItem[]>;

export interface CertificationsSlice {
  certifications: CertificationsDataState;
  loadCertifications: (certifications: CertificationItem[]) => void;
  addCertificationItem: (
    itemDto: CreateCertificationItemDto
  ) => CertificationItem;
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
  ProfileStoreState,
  [],
  [],
  CertificationsSlice
> = (set, get) => ({
  certifications: initialCertificationsStateData,

  loadCertifications: (items) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = items;
        state.certifications.persistedSnapshot = JSON.parse(
          JSON.stringify(items)
        );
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
      display_order:
        itemDto.display_order ??
        (get().certifications.workingCopy?.length || 0),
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
        } else {
          // Item not found, consider logging or handling as an error
        }
      })
    );
  },

  deleteCertificationItem: (itemId) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy =
          state.certifications.workingCopy.filter((item) => item.id !== itemId);
      })
    );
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
  },

  persistCertificationsChanges: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.persistedSnapshot = JSON.parse(
          JSON.stringify(state.certifications.workingCopy)
        );
      })
    );
  },

  openCertificationItemModal: (itemId = null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isItemModalOpen = true;
        state.certifications.editingItemId = itemId;
      })
    );
  },

  closeCertificationItemModal: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isItemModalOpen = false;
        state.certifications.editingItemId = null;
      })
    );
  },
});
