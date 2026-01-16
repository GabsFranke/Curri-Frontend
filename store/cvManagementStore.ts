import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";
import {
  SortField,
  SortOrder,
  SortFields,
} from "@/components/dashboard/cv-management/types";

/**
 * Filter state for CV management view
 */
interface CVManagementFilters {
  searchQuery: string;
  tags: string[];
  favorites: boolean;
  status: CvStatus[];
}

/**
 * State interface for CV Management Store
 * Manages filters, sorting, and selection for the CV management view
 */
interface CVManagementStoreState {
  // Selected CV for detail view
  selectedCvId: string | null;

  // Filter state
  filters: CVManagementFilters;

  // Sort state
  sortBy: SortField;
  sortOrder: SortOrder;

  // Actions
  setSelectedCv: (cvId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setTagFilter: (tags: string[]) => void;
  setFavoriteFilter: (favorites: boolean) => void;
  setStatusFilter: (status: CvStatus[]) => void;
  setSorting: (sortBy: SortField, sortOrder: SortOrder) => void;
  clearFilters: () => void;
}

/**
 * Default filter values
 */
const defaultFilters: CVManagementFilters = {
  searchQuery: "",
  tags: [],
  favorites: false,
  status: [],
};

/**
 * CV Management Store
 *
 * Manages state for the CV management view including:
 * - Selected CV for the detail panel
 * - Filter state (search, tags, favorites, status)
 * - Sort configuration (sortBy, sortOrder)
 *
 * State is persisted to localStorage for consistent user experience.
 * 
 * Note: Chat context management has been moved to chatContextStore.ts
 */
export const useCVManagementStore = create<CVManagementStoreState>()(
  persist(
    immer((set) => ({
      // Initial state
      selectedCvId: null,
      filters: defaultFilters,
      sortBy: SortFields.UPDATED_AT,
      sortOrder: "desc",

      // Selection action
      setSelectedCv: (cvId) =>
        set((state) => {
          state.selectedCvId = cvId;
        }),

      // Filter actions
      setSearchQuery: (query) =>
        set((state) => {
          state.filters.searchQuery = query;
        }),

      setTagFilter: (tags) =>
        set((state) => {
          state.filters.tags = tags;
        }),

      setFavoriteFilter: (favorites) =>
        set((state) => {
          state.filters.favorites = favorites;
        }),

      setStatusFilter: (status) =>
        set((state) => {
          state.filters.status = status;
        }),

      // Sort actions
      setSorting: (sortBy, sortOrder) =>
        set((state) => {
          state.sortBy = sortBy;
          state.sortOrder = sortOrder;
        }),

      // Clear filters action
      clearFilters: () =>
        set((state) => {
          state.filters = { ...defaultFilters };
        }),
    })),
    {
      name: "cv-management-storage",
      partialize: (state) => ({
        selectedCvId: state.selectedCvId,
        filters: state.filters,
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
      }),
    }
  )
);
