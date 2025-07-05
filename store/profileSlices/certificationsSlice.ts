import { StateCreator } from "zustand";
import { produce } from "immer";
import {
  CertificationItem,
  ProfileSectionState,
  ImportSuggestions,
  BulkUpdateCertificationsPayload,
} from "./types";
import {
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/lib/validation/schemas/certificationSchema";
import logger from "@/lib/logger";
import { ProfileStoreState } from "../profileStore";
import { normalizeDateForApi } from "@/lib/utils";
import { v4 as uuidv4 } from "uuid";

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
  saveCertificationsChanges: (
    bulkUpdateCertifications: (
      data: BulkUpdateCertificationsPayload
    ) => Promise<CertificationItem[]>
  ) => Promise<void>;
  discardCertificationsChanges: () => void;
  applyCertificationsImportSuggestions: (
    suggestions: ImportSuggestions<CertificationItem>
  ) => void;
  acceptCertificationSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  discardCertificationSuggestion: (
    itemId: string,
    type: "new" | "updated"
  ) => void;
  openCertificationItemModal: (itemId?: string | null) => void;
  closeCertificationItemModal: () => void;
}

const initialCertificationsStateData: CertificationsDataState = {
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
    const newId = uuidv4(); // Temporary UUID for client-side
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
    logger.debug("Added certification item to working copy:", newItem);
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

  saveCertificationsChanges: async (bulkUpdateCertifications) => {
    const { certifications } = get();
    let { workingCopy } = certifications;
    const { persistedSnapshot, importSuggestions } = certifications;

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
              display_order: state.certifications.workingCopy.length,
            };
            state.certifications.workingCopy.push(itemWithId);
          });

          // Auto-accept updated items
          importSuggestions.updatedItems.forEach((updatedItem) => {
            const existingIndex = state.certifications.workingCopy.findIndex(
              (item) => item.id === updatedItem.id
            );
            if (existingIndex !== -1) {
              state.certifications.workingCopy[existingIndex] = updatedItem;
            } else {
              state.certifications.workingCopy.push(updatedItem);
            }
          });
        })
      );

      // Update local variables with the new state
      const updatedState = get();
      workingCopy = updatedState.certifications.workingCopy;
    }

    set(
      produce((state: ProfileStoreState) => {
        state.certifications.isLoading = true;
      })
    );

    try {
      const itemsToCreate: CreateCertificationItemDto[] = workingCopy
        .filter((item) => {
          // Items are "new" if they don't exist in persistedSnapshot
          // This covers items from import suggestions, manual additions, etc.
          return !persistedSnapshot.some((p) => p.id === item.id);
        })
        .map(({ id: _id, ...rest }) => ({
          // Destructure id to omit it
          ...rest,
          issue_date: normalizeDateForApi(rest.issue_date),
          expiration_date: normalizeDateForApi(rest.expiration_date),
        }));

      const itemsToUpdate: UpdateCertificationItemDto[] = workingCopy
        .filter((item) => {
          // Items are "to update" if they exist in persistedSnapshot but have changes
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
          state.certifications.importSuggestions = {
            newItems: [],
            updatedItems: [],
          };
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
        state.certifications.importSuggestions = {
          newItems: [],
          updatedItems: [],
        };
        state.certifications.isDirty = false;
        state.certifications.hasActiveSuggestions = false;
      })
    );
  },

  applyCertificationsImportSuggestions: (suggestions) =>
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

        state.certifications.importSuggestions = {
          newItems: newItemsWithIds,
          updatedItems: updatedItemsWithIds,
        };
        state.certifications.hasActiveSuggestions =
          newItemsWithIds.length > 0 || updatedItemsWithIds.length > 0;
        state.certifications.isDirty = true; // Mark as dirty since we have pending suggestions
      })
    ),

  acceptCertificationSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions, workingCopy } = state.certifications;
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
            state.certifications.hasActiveSuggestions = false;
            state.certifications.isDirty = false;
          }
        }
      })
    ),

  discardCertificationSuggestion: (itemId, type) =>
    set(
      produce((state: ProfileStoreState) => {
        const { importSuggestions } = state.certifications;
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
          state.certifications.hasActiveSuggestions = false;
          state.certifications.isDirty = false;
        } else {
          state.certifications.hasActiveSuggestions = true;
        }
      })
    ),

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
