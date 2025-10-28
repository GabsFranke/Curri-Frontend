import { renderHook, act } from "@testing-library/react";
import { useCVManagementStore } from "../cvManagementStore";
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";
import { SortFields } from "@/components/dashboard/cv-management/types";

describe("cvManagementStore", () => {
  beforeEach(() => {
    // Reset store before each test
    const { result } = renderHook(() => useCVManagementStore());
    act(() => {
      result.current.clearFilters();
      result.current.setSelectedCv(null);
      result.current.setSorting(SortFields.UPDATED_AT, "desc");
    });
  });

  describe("initial state", () => {
    it("should have correct initial state", () => {
      const { result } = renderHook(() => useCVManagementStore());

      expect(result.current.selectedCvId).toBeNull();
      expect(result.current.filters).toEqual({
        searchQuery: "",
        tags: [],
        favorites: false,
        status: [],
      });
      expect(result.current.sortBy).toBe(SortFields.UPDATED_AT);
      expect(result.current.sortOrder).toBe("desc");
    });
  });

  describe("setSelectedCv", () => {
    it("should set selected CV ID", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSelectedCv("cv-123");
      });

      expect(result.current.selectedCvId).toBe("cv-123");
    });

    it("should update selected CV ID", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSelectedCv("cv-123");
      });
      expect(result.current.selectedCvId).toBe("cv-123");

      act(() => {
        result.current.setSelectedCv("cv-456");
      });
      expect(result.current.selectedCvId).toBe("cv-456");
    });

    it("should clear selected CV ID", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSelectedCv("cv-123");
      });
      expect(result.current.selectedCvId).toBe("cv-123");

      act(() => {
        result.current.setSelectedCv(null);
      });
      expect(result.current.selectedCvId).toBeNull();
    });
  });

  describe("setSearchQuery", () => {
    it("should set search query", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSearchQuery("software engineer");
      });

      expect(result.current.filters.searchQuery).toBe("software engineer");
    });

    it("should update search query", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSearchQuery("developer");
      });
      expect(result.current.filters.searchQuery).toBe("developer");

      act(() => {
        result.current.setSearchQuery("frontend");
      });
      expect(result.current.filters.searchQuery).toBe("frontend");
    });

    it("should clear search query", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSearchQuery("test");
      });
      expect(result.current.filters.searchQuery).toBe("test");

      act(() => {
        result.current.setSearchQuery("");
      });
      expect(result.current.filters.searchQuery).toBe("");
    });
  });

  describe("setTagFilter", () => {
    it("should set tag filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setTagFilter(["tech", "remote"]);
      });

      expect(result.current.filters.tags).toEqual(["tech", "remote"]);
    });

    it("should update tag filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setTagFilter(["tech"]);
      });
      expect(result.current.filters.tags).toEqual(["tech"]);

      act(() => {
        result.current.setTagFilter(["tech", "startup", "remote"]);
      });
      expect(result.current.filters.tags).toEqual(["tech", "startup", "remote"]);
    });

    it("should clear tag filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setTagFilter(["tech", "remote"]);
      });
      expect(result.current.filters.tags).toEqual(["tech", "remote"]);

      act(() => {
        result.current.setTagFilter([]);
      });
      expect(result.current.filters.tags).toEqual([]);
    });
  });

  describe("setFavoriteFilter", () => {
    it("should set favorite filter to true", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setFavoriteFilter(true);
      });

      expect(result.current.filters.favorites).toBe(true);
    });

    it("should set favorite filter to false", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setFavoriteFilter(true);
      });
      expect(result.current.filters.favorites).toBe(true);

      act(() => {
        result.current.setFavoriteFilter(false);
      });
      expect(result.current.filters.favorites).toBe(false);
    });

    it("should toggle favorite filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      expect(result.current.filters.favorites).toBe(false);

      act(() => {
        result.current.setFavoriteFilter(true);
      });
      expect(result.current.filters.favorites).toBe(true);

      act(() => {
        result.current.setFavoriteFilter(false);
      });
      expect(result.current.filters.favorites).toBe(false);
    });
  });

  describe("setStatusFilter", () => {
    it("should set status filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setStatusFilter([CvStatus.DRAFT, CvStatus.FINALIZED]);
      });

      expect(result.current.filters.status).toEqual([
        CvStatus.DRAFT,
        CvStatus.FINALIZED,
      ]);
    });

    it("should update status filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setStatusFilter([CvStatus.DRAFT]);
      });
      expect(result.current.filters.status).toEqual([CvStatus.DRAFT]);

      act(() => {
        result.current.setStatusFilter([
          CvStatus.DRAFT,
          CvStatus.PREVIEW_READY,
          CvStatus.FINALIZED,
        ]);
      });
      expect(result.current.filters.status).toEqual([
        CvStatus.DRAFT,
        CvStatus.PREVIEW_READY,
        CvStatus.FINALIZED,
      ]);
    });

    it("should clear status filter", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setStatusFilter([CvStatus.DRAFT, CvStatus.ARCHIVED]);
      });
      expect(result.current.filters.status).toEqual([
        CvStatus.DRAFT,
        CvStatus.ARCHIVED,
      ]);

      act(() => {
        result.current.setStatusFilter([]);
      });
      expect(result.current.filters.status).toEqual([]);
    });
  });

  describe("setSorting", () => {
    it("should set sort by updated_at descending", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSorting(SortFields.UPDATED_AT, "desc");
      });

      expect(result.current.sortBy).toBe(SortFields.UPDATED_AT);
      expect(result.current.sortOrder).toBe("desc");
    });

    it("should set sort by cv_name ascending", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSorting(SortFields.CV_NAME, "asc");
      });

      expect(result.current.sortBy).toBe(SortFields.CV_NAME);
      expect(result.current.sortOrder).toBe("asc");
    });

    it("should set sort by application_count descending", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSorting(SortFields.APPLICATION_COUNT, "desc");
      });

      expect(result.current.sortBy).toBe(SortFields.APPLICATION_COUNT);
      expect(result.current.sortOrder).toBe("desc");
    });

    it("should set sort by created_at ascending", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSorting(SortFields.CREATED_AT, "asc");
      });

      expect(result.current.sortBy).toBe(SortFields.CREATED_AT);
      expect(result.current.sortOrder).toBe("asc");
    });

    it("should update sorting configuration", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSorting(SortFields.CV_NAME, "asc");
      });
      expect(result.current.sortBy).toBe(SortFields.CV_NAME);
      expect(result.current.sortOrder).toBe("asc");

      act(() => {
        result.current.setSorting(SortFields.UPDATED_AT, "desc");
      });
      expect(result.current.sortBy).toBe(SortFields.UPDATED_AT);
      expect(result.current.sortOrder).toBe("desc");
    });
  });

  describe("clearFilters", () => {
    it("should reset all filters to default values", () => {
      const { result } = renderHook(() => useCVManagementStore());

      // Set various filters
      act(() => {
        result.current.setSearchQuery("test query");
        result.current.setTagFilter(["tech", "remote"]);
        result.current.setFavoriteFilter(true);
        result.current.setStatusFilter([CvStatus.DRAFT, CvStatus.FINALIZED]);
      });

      expect(result.current.filters.searchQuery).toBe("test query");
      expect(result.current.filters.tags).toEqual(["tech", "remote"]);
      expect(result.current.filters.favorites).toBe(true);
      expect(result.current.filters.status).toEqual([
        CvStatus.DRAFT,
        CvStatus.FINALIZED,
      ]);

      // Clear filters
      act(() => {
        result.current.clearFilters();
      });

      expect(result.current.filters).toEqual({
        searchQuery: "",
        tags: [],
        favorites: false,
        status: [],
      });
    });

    it("should not affect selected CV or sorting", () => {
      const { result } = renderHook(() => useCVManagementStore());

      // Set filters, selection, and sorting
      act(() => {
        result.current.setSearchQuery("test");
        result.current.setSelectedCv("cv-123");
        result.current.setSorting(SortFields.CV_NAME, "asc");
      });

      // Clear filters
      act(() => {
        result.current.clearFilters();
      });

      // Selection and sorting should remain unchanged
      expect(result.current.selectedCvId).toBe("cv-123");
      expect(result.current.sortBy).toBe(SortFields.CV_NAME);
      expect(result.current.sortOrder).toBe("asc");
    });
  });

  describe("combined operations", () => {
    it("should handle multiple filter updates", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSearchQuery("engineer");
        result.current.setTagFilter(["tech"]);
        result.current.setFavoriteFilter(true);
        result.current.setStatusFilter([CvStatus.FINALIZED]);
      });

      expect(result.current.filters).toEqual({
        searchQuery: "engineer",
        tags: ["tech"],
        favorites: true,
        status: [CvStatus.FINALIZED],
      });
    });

    it("should handle selection, filtering, and sorting together", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setSelectedCv("cv-789");
        result.current.setSearchQuery("developer");
        result.current.setTagFilter(["startup", "remote"]);
        result.current.setSorting(SortFields.APPLICATION_COUNT, "desc");
      });

      expect(result.current.selectedCvId).toBe("cv-789");
      expect(result.current.filters.searchQuery).toBe("developer");
      expect(result.current.filters.tags).toEqual(["startup", "remote"]);
      expect(result.current.sortBy).toBe(SortFields.APPLICATION_COUNT);
      expect(result.current.sortOrder).toBe("desc");
    });
  });
});
