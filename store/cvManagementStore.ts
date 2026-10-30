import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";
import {
  GalleryGroupBy,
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
 * State of the All CVs gallery, kept apart from the CV List panel's own
 * filters and sort so the two never change each other.
 */
export interface CVGalleryState {
  filters: CVManagementFilters;
  sortBy: SortField;
  sortOrder: SortOrder;
  groupBy: GalleryGroupBy;
  /** Keys of the collapsed groups (`groupCvs` keys, prefixed by the group-by). */
  collapsedGroups: string[];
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

  // All CVs gallery state
  gallery: CVGalleryState;

  // Actions
  setSelectedCv: (cvId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setTagFilter: (tags: string[]) => void;
  setFavoriteFilter: (favorites: boolean) => void;
  setStatusFilter: (status: CvStatus[]) => void;
  setSorting: (sortBy: SortField, sortOrder: SortOrder) => void;
  clearFilters: () => void;

  // Gallery actions
  setGallerySearchQuery: (query: string) => void;
  setGalleryTagFilter: (tags: string[]) => void;
  setGalleryFavoriteFilter: (favorites: boolean) => void;
  setGalleryStatusFilter: (status: CvStatus[]) => void;
  setGallerySorting: (sortBy: SortField, sortOrder: SortOrder) => void;
  setGalleryGroupBy: (groupBy: GalleryGroupBy) => void;
  toggleGalleryGroupCollapsed: (groupKey: string) => void;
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
 * Default gallery state: one grid, most recently updated first
 */
export const defaultGalleryState: CVGalleryState = {
  filters: defaultFilters,
  sortBy: SortFields.UPDATED_AT,
  sortOrder: "desc",
  groupBy: "none",
  collapsedGroups: [],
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
      gallery: defaultGalleryState,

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

      // Gallery actions
      setGallerySearchQuery: (query) =>
        set((state) => {
          state.gallery.filters.searchQuery = query;
        }),

      setGalleryTagFilter: (tags) =>
        set((state) => {
          state.gallery.filters.tags = tags;
        }),

      setGalleryFavoriteFilter: (favorites) =>
        set((state) => {
          state.gallery.filters.favorites = favorites;
        }),

      setGalleryStatusFilter: (status) =>
        set((state) => {
          state.gallery.filters.status = status;
        }),

      setGallerySorting: (sortBy, sortOrder) =>
        set((state) => {
          state.gallery.sortBy = sortBy;
          state.gallery.sortOrder = sortOrder;
        }),

      setGalleryGroupBy: (groupBy) =>
        set((state) => {
          state.gallery.groupBy = groupBy;
        }),

      toggleGalleryGroupCollapsed: (groupKey) =>
        set((state) => {
          const collapsed = state.gallery.collapsedGroups;
          state.gallery.collapsedGroups = collapsed.includes(groupKey)
            ? collapsed.filter((key) => key !== groupKey)
            : [...collapsed, groupKey];
        }),
    })),
    {
      name: "cv-management-storage",
      // Version 1: the gallery's default grouping went from recency to none; a stored recency was that default.
      // Its status filter became one chip at a time: a status from the old multi-select starts over at All,
      // so the pressed chip always matches the CVs shown.
      version: 1,
      migrate: (persisted, version) => {
        const state = persisted as Partial<CVManagementStoreState>;
        if (version < 1 && state.gallery) {
          const { gallery } = state;
          return {
            ...state,
            gallery: {
              ...gallery,
              groupBy: gallery.groupBy === "recency" ? "none" : gallery.groupBy,
              filters: { ...gallery.filters, status: [] },
            },
          };
        }
        return state;
      },
      // Older payloads have no `gallery`: the shallow merge keeps its defaults.
      partialize: (state) => ({
        selectedCvId: state.selectedCvId,
        filters: state.filters,
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
        gallery: state.gallery,
      }),
    }
  )
);
