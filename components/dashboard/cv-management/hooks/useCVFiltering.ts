import { useMemo } from "react";
import { CvMetadata, CvStatus } from "../../cv-view/types/cv.types";
import { SortField, SortOrder, SortFields } from "../types";

interface FilterOptions {
  searchQuery: string;
  tags: string[];
  status: CvStatus[];
  favorites: boolean;
}

/** CV fields the search can match */
export type CVSearchField = "cv_name" | "job_title" | "company_name";

const NAME_ONLY: readonly CVSearchField[] = ["cv_name"];

interface UseCVFilteringProps {
  cvs: CvMetadata[] | undefined;
  filters: FilterOptions;
  sortBy: SortField;
  sortOrder: SortOrder;
  /** Fields the search matches (default: the CV name only). */
  searchFields?: readonly CVSearchField[];
}

/**
 * Custom hook for filtering and sorting CVs
 */
export const useCVFiltering = ({
  cvs,
  filters,
  sortBy,
  sortOrder,
  searchFields = NAME_ONLY,
}: UseCVFilteringProps) => {
  const filteredAndSortedCvs = useMemo(() => {
    if (!cvs) return [];

    let filtered = [...cvs];

    // Apply search filter
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      filtered = filtered.filter((cv) =>
        searchFields.some((field) => cv[field]?.toLowerCase().includes(query))
      );
    }

    // Apply tag filter
    if (filters.tags.length > 0) {
      filtered = filtered.filter((cv) =>
        cv.tags?.some((tag) => filters.tags.includes(tag))
      );
    }

    // Apply status filter
    if (filters.status.length > 0) {
      filtered = filtered.filter((cv) =>
        cv.status ? filters.status.includes(cv.status) : false
      );
    }

    // Apply favorites filter
    if (filters.favorites) {
      filtered = filtered.filter((cv) => cv.is_favorite === true);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: string | number | Date | undefined;
      let bValue: string | number | Date | undefined;

      switch (sortBy) {
        case SortFields.CV_NAME:
          aValue = a.cv_name?.toLowerCase() || "";
          bValue = b.cv_name?.toLowerCase() || "";
          break;
        case SortFields.APPLICATION_COUNT:
          aValue = a.application_count || 0;
          bValue = b.application_count || 0;
          break;
        case SortFields.CREATED_AT:
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
        case SortFields.UPDATED_AT:
        default:
          aValue = new Date(a.updated_at).getTime();
          bValue = new Date(b.updated_at).getTime();
          break;
      }

      if (aValue < bValue) return sortOrder === "asc" ? -1 : 1;
      if (aValue > bValue) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [cvs, filters, sortBy, sortOrder, searchFields]);

  return { filteredAndSortedCvs };
};
