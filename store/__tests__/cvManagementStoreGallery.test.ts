import { act } from "@testing-library/react";
import { defaultGalleryState, useCVManagementStore } from "../cvManagementStore";
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";
import { SortFields } from "@/components/dashboard/cv-management/types";

const STORAGE_KEY = "cv-management-storage";

const resetStore = () =>
  useCVManagementStore.setState({
    selectedCvId: null,
    filters: { searchQuery: "", tags: [], favorites: false, status: [] },
    sortBy: SortFields.UPDATED_AT,
    sortOrder: "desc",
    gallery: defaultGalleryState,
  });

beforeEach(() => {
  localStorage.clear();
  resetStore();
});

describe("cvManagementStore gallery", () => {
  it("defaults to one grid without groups, most recently updated first", () => {
    expect(useCVManagementStore.getState().gallery).toEqual({
      filters: { searchQuery: "", tags: [], favorites: false, status: [] },
      sortBy: SortFields.UPDATED_AT,
      sortOrder: "desc",
      groupBy: "none",
      collapsedGroups: [],
    });
  });

  it("moves a stored recency grouping, the old default, to none, and keeps another choice", async () => {
    const stored = (groupBy: string) =>
      JSON.stringify({ state: { gallery: { ...defaultGalleryState, groupBy } }, version: 0 });

    localStorage.setItem(STORAGE_KEY, stored("recency"));
    await act(async () => {
      await useCVManagementStore.persist.rehydrate();
    });
    expect(useCVManagementStore.getState().gallery.groupBy).toBe("none");

    localStorage.setItem(STORAGE_KEY, stored("role"));
    await act(async () => {
      await useCVManagementStore.persist.rehydrate();
    });
    expect(useCVManagementStore.getState().gallery.groupBy).toBe("role");
  });

  it("starts a stored status filter from the old multi-select over at All, and keeps the other filters", async () => {
    const filters = { searchQuery: "lead", tags: ["backend"], favorites: true, status: [CvStatus.FINALIZED, CvStatus.DRAFT] };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { gallery: { ...defaultGalleryState, groupBy: "company", filters } }, version: 0 })
    );
    await act(async () => {
      await useCVManagementStore.persist.rehydrate();
    });

    const { gallery } = useCVManagementStore.getState();
    expect(gallery.filters).toEqual({ ...filters, status: [] });
    expect(gallery.groupBy).toBe("company");
  });

  it("keeps a status filter stored by the chips", async () => {
    const filters = { ...defaultGalleryState.filters, status: [CvStatus.DRAFT, CvStatus.ERROR] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { gallery: { ...defaultGalleryState, filters } }, version: 1 }));
    await act(async () => {
      await useCVManagementStore.persist.rehydrate();
    });

    expect(useCVManagementStore.getState().gallery.filters.status).toEqual([CvStatus.DRAFT, CvStatus.ERROR]);
  });

  it("changes only the gallery, never the panel's filters and sort", () => {
    const store = useCVManagementStore.getState();
    act(() => {
      store.setGallerySearchQuery("acme");
      store.setGalleryTagFilter(["remote"]);
      store.setGalleryFavoriteFilter(true);
      store.setGalleryStatusFilter([CvStatus.ARCHIVED]);
      store.setGallerySorting(SortFields.CV_NAME, "asc");
      store.setGalleryGroupBy("company");
    });

    const state = useCVManagementStore.getState();
    expect(state.gallery).toEqual({
      filters: { searchQuery: "acme", tags: ["remote"], favorites: true, status: [CvStatus.ARCHIVED] },
      sortBy: SortFields.CV_NAME,
      sortOrder: "asc",
      groupBy: "company",
      collapsedGroups: [],
    });
    expect(state.filters).toEqual({ searchQuery: "", tags: [], favorites: false, status: [] });
    expect(state.sortBy).toBe(SortFields.UPDATED_AT);
    expect(state.sortOrder).toBe("desc");
  });

  it("toggles a collapsed group", () => {
    act(() => useCVManagementStore.getState().toggleGalleryGroupCollapsed("recency:older"));
    expect(useCVManagementStore.getState().gallery.collapsedGroups).toEqual(["recency:older"]);

    act(() => useCVManagementStore.getState().toggleGalleryGroupCollapsed("recency:older"));
    expect(useCVManagementStore.getState().gallery.collapsedGroups).toEqual([]);
  });

  it("persists the gallery with the panel state", () => {
    act(() => useCVManagementStore.getState().setGalleryGroupBy("status"));

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.state.gallery.groupBy).toBe("status");
    expect(stored.state).toHaveProperty("selectedCvId");
  });

  it("loads an older payload without gallery: gallery defaults, panel state kept", async () => {
    // A fresh page load: defaults in memory, a stored payload that predates `gallery`.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          selectedCvId: "cv-9",
          filters: { searchQuery: "lead", tags: ["backend"], favorites: true, status: [CvStatus.DRAFT] },
          sortBy: SortFields.CV_NAME,
          sortOrder: "asc",
        },
        version: 0,
      })
    );

    await act(async () => {
      await useCVManagementStore.persist.rehydrate();
    });

    const state = useCVManagementStore.getState();
    expect(state.selectedCvId).toBe("cv-9");
    expect(state.filters).toEqual({
      searchQuery: "lead",
      tags: ["backend"],
      favorites: true,
      status: [CvStatus.DRAFT],
    });
    expect(state.sortBy).toBe(SortFields.CV_NAME);
    expect(state.sortOrder).toBe("asc");
    expect(state.gallery).toEqual(defaultGalleryState);
    expect(typeof state.setGalleryGroupBy).toBe("function");
  });
});
