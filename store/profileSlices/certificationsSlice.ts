import { StateCreator } from "zustand";
import type { ProfileSectionState, CertificationItem } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the Certifications section
export interface CertificationsSlice {
  certifications: ProfileSectionState<CertificationItem[]>;
  loadCertifications: (persistedData: CertificationItem[]) => void;
  addCertificationItemWorkingCopy: (
    newItemData: Omit<CertificationItem, "id" | "display_order">
  ) => void;
  updateCertificationItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<CertificationItem>
  ) => void;
  deleteCertificationItemWorkingCopy: (itemId: string) => void;
  reorderCertificationItemsWorkingCopy: (
    reorderedItems: CertificationItem[]
  ) => void;
  revertCertifications: () => void;
  markCertificationsPersisted: (newPersistedData: CertificationItem[]) => void;
  // Certifications are factual, less likely for AI suggestion on items/section for now
  setCertificationsLoading: (isLoading: boolean) => void;
  setCertificationsError: (error: string | null) => void;
}

const initialCertificationsState: ProfileSectionState<CertificationItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],

  isLoading: false,
  error: null,
};

export const createCertificationsSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  CertificationsSlice
> = (set, get) => ({
  certifications: initialCertificationsState,
  loadCertifications: (persistedData) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],

        isLoading: false,
        error: null,
      },
    })),
  addCertificationItemWorkingCopy: (newItemData) =>
    set((state: ProfileStoreState) => {
      const newId = `temp-${Date.now()}`;
      const newOrder = state.certifications.workingCopy.length;
      const newItem: CertificationItem = {
        ...newItemData,
        id: newId,
        display_order: newOrder,
        name: newItemData.name || "", // name is required
        issuingOrganization: newItemData.issuingOrganization || "", // issuingOrganization is required
      };
      return {
        certifications: {
          ...state.certifications,
          workingCopy: [...state.certifications.workingCopy, newItem],
        },
      };
    }),
  updateCertificationItemWorkingCopy: (itemId, updatedFields) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        workingCopy: state.certifications.workingCopy.map(
          (item: CertificationItem) =>
            item.id === itemId ? { ...item, ...updatedFields } : item
        ),
      },
    })),
  deleteCertificationItemWorkingCopy: (itemId) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        workingCopy: state.certifications.workingCopy.filter(
          (item: CertificationItem) => item.id !== itemId
        ),
      },
    })),
  reorderCertificationItemsWorkingCopy: (reorderedItems) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        workingCopy: reorderedItems.map((item: CertificationItem, index) => ({
          ...item,
          display_order: index,
        })),
      },
    })),
  revertCertifications: () =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        workingCopy: [...state.certifications.persistedSnapshot],
      },
    })),
  markCertificationsPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData],

        isLoading: false,
      },
    })),
  setCertificationsLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        isLoading,
      },
    })),
  setCertificationsError: (error) =>
    set((state: ProfileStoreState) => ({
      certifications: {
        ...state.certifications,
        error,
        isLoading: false,
      },
    })),
});
