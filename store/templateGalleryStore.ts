import { create } from "zustand";
import { persist } from "zustand/middleware";

/** The orders of the template list (`GET /templates?sort=`). */
export type TemplateSort = "newest" | "oldest" | "name_asc" | "name_desc";

/** Styles: a row per style. Photo: a row with a photo spot, a row without. None: one paged grid of everything. */
export type TemplateGroupBy = "styles" | "photo" | "none";

interface TemplateGalleryStoreState {
  sort: TemplateSort;
  groupBy: TemplateGroupBy;
  /** Keys of the collapsed rows (a group's id). */
  collapsedGroups: string[];
  setSort: (sort: TemplateSort) => void;
  setGroupBy: (groupBy: TemplateGroupBy) => void;
  toggleGroupCollapsed: (key: string) => void;
}

/**
 * The Templates gallery's view choices, kept in localStorage like the CVs
 * gallery's (`cvManagementStore`): sort, group by and which rows are
 * collapsed. The Templates page and Browse all share them.
 */
export const useTemplateGalleryStore = create<TemplateGalleryStoreState>()(
  persist(
    (set) => ({
      sort: "newest",
      groupBy: "styles",
      collapsedGroups: [],
      setSort: (sort) => set({ sort }),
      setGroupBy: (groupBy) => set({ groupBy }),
      toggleGroupCollapsed: (key) =>
        set((state) => ({
          collapsedGroups: state.collapsedGroups.includes(key)
            ? state.collapsedGroups.filter((item) => item !== key)
            : [...state.collapsedGroups, key],
        })),
    }),
    {
      name: "template-gallery-storage",
      version: 1,
      // Version 0 grouped by the fixed groups ("groups"); styles are the groups now.
      migrate: (persisted) => {
        const state = persisted as Partial<TemplateGalleryStoreState>;
        const groupBy = state.groupBy === "photo" || state.groupBy === "none" ? state.groupBy : "styles";
        return { ...state, groupBy } as TemplateGalleryStoreState;
      },
    }
  )
);
