import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import {
  CvStatus,
  CvMetadata,
} from "@/components/dashboard/cv-view/types/cv.types";
import {
  SortField,
  SortOrder,
  SortFields,
} from "@/components/dashboard/cv-management/types";

/**
 * Active chat context for job application details
 * Note: CV ID is stored separately in selectedCvId
 */
export interface ActiveChatContext {
  cvName: string | null;
  jobTitle: string | null;
  companyName: string | null;
  jobDescription: string | null;
  jobPostUrl: string | null;
}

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
 * Manages filters, sorting, selection, and active chat context for the CV management view
 */
interface CVManagementStoreState {
  // Selected CV for detail view
  selectedCvId: string | null;

  // Active chat context
  activeChatContext: ActiveChatContext;

  // Filter state
  filters: CVManagementFilters;

  // Sort state
  sortBy: SortField;
  sortOrder: SortOrder;

  // Actions
  setSelectedCv: (cvId: string | null) => void;
  setActiveChatContext: (context: Partial<ActiveChatContext>) => void;
  clearActiveChatContext: () => void;
  updateContextFromCv: (cvMetadata: CvMetadata) => void;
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
 * Default active chat context
 */
const defaultActiveChatContext: ActiveChatContext = {
  cvName: null,
  jobTitle: null,
  companyName: null,
  jobDescription: null,
  jobPostUrl: null,
};

/**
 * CV Management Store
 *
 * Manages state for the CV management view including:
 * - Selected CV for the detail panel
 * - Active chat context (CV name, job details for chat header display)
 * - Filter state (search, tags, favorites, status)
 * - Sort configuration (sortBy, sortOrder)
 *
 * State is persisted to localStorage for consistent user experience.
 */
export const useCVManagementStore = create<CVManagementStoreState>()(
  persist(
    immer((set) => ({
      // Initial state
      selectedCvId: null,
      activeChatContext: defaultActiveChatContext,
      filters: defaultFilters,
      sortBy: SortFields.UPDATED_AT,
      sortOrder: "desc",

      // Selection action
      setSelectedCv: (cvId) =>
        set((state) => {
          state.selectedCvId = cvId;
        }),

      // Active chat context actions
      setActiveChatContext: (context) =>
        set((state) => {
          state.activeChatContext = {
            ...state.activeChatContext,
            ...context,
          };
        }),

      clearActiveChatContext: () =>
        set((state) => {
          state.activeChatContext = { ...defaultActiveChatContext };
          state.selectedCvId = null;
        }),

      updateContextFromCv: (cvMetadata) =>
        set((state) => {
          // Update selected CV ID
          state.selectedCvId = cvMetadata.id;
          // Update job context
          state.activeChatContext = {
            cvName: cvMetadata.cv_name || null,
            jobTitle: cvMetadata.job_title || null,
            companyName: cvMetadata.company_name || null,
            jobDescription: cvMetadata.job_description || null,
            jobPostUrl: cvMetadata.job_post_url || null,
          };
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
        activeChatContext: state.activeChatContext,
        filters: state.filters,
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
      }),
    }
  )
);
