import { create } from "zustand";
import isEqual from "lodash/isEqual";
import { diffContent, type CvFieldChange } from "@/components/dashboard/cv-workspace/cvDiff";

/**
 * Curri's edits to a CV, shown as tracked changes until the user accepts or
 * undoes them. One entry per changed field; the path is its id.
 */
export interface CvSuggestionState {
  byCv: Record<string, CvFieldChange[]>;
  /** Records an agent update of a CV's content (before and after the update). */
  record: (cvId: string, before: unknown, after: unknown) => void;
  /** Drops one suggestion (accepted, undone, or edited by the user). */
  resolve: (cvId: string, path: string) => void;
  clear: (cvId: string) => void;
}

export const useCvSuggestionStore = create<CvSuggestionState>((set) => ({
  byCv: {},

  record: (cvId, before, after) =>
    set((state) => {
      const pending = [...(state.byCv[cvId] ?? [])];
      for (const change of diffContent(before, after)) {
        const index = pending.findIndex((item) => item.path === change.path);
        if (index === -1) {
          pending.push(change);
          continue;
        }
        // A field Curri changes twice keeps its first "before".
        const merged = { ...pending[index], after: change.after };
        if (isEqual(merged.before, merged.after)) pending.splice(index, 1);
        else pending[index] = merged;
      }
      return { byCv: { ...state.byCv, [cvId]: pending } };
    }),

  resolve: (cvId, path) =>
    set((state) => ({
      byCv: { ...state.byCv, [cvId]: (state.byCv[cvId] ?? []).filter((item) => item.path !== path) },
    })),

  clear: (cvId) =>
    set((state) => {
      const { [cvId]: _removed, ...rest } = state.byCv;
      return { byCv: rest };
    }),
}));
