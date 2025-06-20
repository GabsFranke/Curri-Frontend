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
import { bulkUpdateCertifications } from "@/lib/apiClient";
import { normalizeDateForApi } from "@/lib/utils";

type CertificationsDataState = ProfileSectionState<CertificationItem[]>;

export interface CertificationsSlice {
  certifications: CertificationsDataState;
  loadCertifications: (serverData: CertificationItem[]) => void;
  addCertificationItem: (
    itemDto: CreateCertificationItemDto
  ) => CertificationItem;
  updateCertificationItem: (
    itemId: string,
    itemDto: UpdateCertificationItemDto
  ) => void;
  deleteCertificationItem: (itemId: string) => void;
  setCertificationsWorkingCopy: (items: CertificationItem[]) => void;
  saveCertificationsSuccess: (savedData: CertificationItem[]) => void;
  saveCertificationsChanges: () => Promise<void>;
  discardCertificationsChanges: () => void;
  applyCertificationsSuggestion: (suggestions: CertificationItem[]) => void;
  openCertificationItemModal: (itemId?: string | null) => void;
  closeCertificationItemModal: () => void;
}

const initialCertificationsStateData: CertificationsDataState = {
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

export const createCertificationsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  CertificationsSlice
> = (set, get) => ({
  certifications: initialCertificationsStateData,

  loadCertifications: (serverData) => {
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.certifications.persistedSnapshot = [...serverData];

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.certifications.hasActiveSuggestions) {
          state.certifications.workingCopy = [...serverData];
          state.certifications.isDirty = false;
        }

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
        state.certifications.isDirty = true;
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
          state.certifications.isDirty = true;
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
        state.certifications.isDirty = true;
      })
    );
  },

  setCertificationsWorkingCopy: (items) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = items;
        state.certifications.isDirty = true;
      })
    );
  },

  saveCertificationsSuccess: (savedData) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.persistedSnapshot = [...savedData];
        state.certifications.workingCopy = [...savedData];
        state.certifications.persistedSuggestions = null;
        state.certifications.isDirty = false;
        state.certifications.hasActiveSuggestions = false;
        state.certifications.isLoading = false;
      })
    );
  },

  saveCertificationsChanges: async () => {
    const { certifications } = get();
    const { workingCopy, persistedSnapshot } = certifications;

    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateCertificationItemDto[] = workingCopy
        .filter((item) => item.id.startsWith("suggestion-"))
        .map(({ ...rest }) => ({
          ...rest,
          issue_date: normalizeDateForApi(rest.issue_date),
          expiration_date: normalizeDateForApi(rest.expiration_date),
        }));

      const itemsToUpdate: UpdateCertificationItemDto[] = workingCopy
        .filter((item) => !item.id.startsWith("suggestion-"))
        .filter((item) => {
          const original = persistedSnapshot.find((p) => p.id === item.id);
          return original && JSON.stringify(item) !== JSON.stringify(original);
        })
        .map((item) => ({
          ...item,
          issue_date: normalizeDateForApi(item.issue_date),
          expiration_date: normalizeDateForApi(item.expiration_date),
        }));

      const itemIdsToDelete = persistedSnapshot
        .filter((pItem) => !workingCopy.some((wItem) => wItem.id === pItem.id))
        .map((item) => item.id);

      const savedData = await bulkUpdateCertifications({
        itemsToCreate,
        itemsToUpdate,
        itemIdsToDelete,
      });

      set(
        produce((state: ProfileStoreState) => {
          state.certifications.persistedSnapshot = [...savedData];
          state.certifications.workingCopy = [...savedData];
          state.certifications.persistedSuggestions = null;
          state.certifications.isDirty = false;
          state.certifications.hasActiveSuggestions = false;
          state.certifications.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.certifications.error = "Failed to save changes.";
          state.certifications.isLoading = false;
        })
      );
    }
  },

  discardCertificationsChanges: () => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.workingCopy = [
          ...state.certifications.persistedSnapshot,
        ];
        state.certifications.persistedSuggestions = null;
        state.certifications.isDirty = false;
        state.certifications.hasActiveSuggestions = false;
      })
    );
  },

  applyCertificationsSuggestion: (suggestions) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.persistedSuggestions = suggestions.map(
          (item, index) => ({
            ...item,
            id: `suggestion-${Date.now()}-${index}`,
            display_order: index,
          })
        );
        state.certifications.workingCopy = [
          ...state.certifications.persistedSuggestions,
        ];
        state.certifications.isDirty = true;
        state.certifications.hasActiveSuggestions = true;
      })
    );
  },

  openCertificationItemModal: (itemId?: string | null) => {
    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isItemModalOpen = true;
        state.certifications.editingItemId = itemId || null;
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
