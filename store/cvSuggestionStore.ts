import { create } from "zustand";
import isEqual from "lodash/isEqual";
import { diffContent, getAtPath, isWithinPath, setAtPath, type CvFieldChange } from "@/lib/cvDiff";

/**
 * Curri's edits to a CV, shown as tracked changes until the user accepts or
 * undoes them. One entry per changed field; the path is its id. A suggestion
 * holds only while the CV still has its `after` value at its path.
 */
export interface CvSuggestionState {
  byCv: Record<string, CvFieldChange[]>;
  /** Records an agent update of a CV's content (before and after the update). */
  record: (cvId: string, before: unknown, after: unknown) => void;
  /** Drops the suggestions whose path no longer holds their `after` value in `content`. */
  prune: (cvId: string, content: unknown) => void;
  /** Drops one suggestion (accepted or undone). */
  resolve: (cvId: string, path: string) => void;
  clear: (cvId: string) => void;
}

export const useCvSuggestionStore = create<CvSuggestionState>((set) => ({
  byCv: {},

  record: (cvId, before, after) =>
    set((state) => {
      let pending = state.byCv[cvId] ?? [];
      for (const change of diffContent(before, after)) {
        // A field Curri changes again keeps its first "before"; a change
        // inside an earlier one updates that one's "after".
        const outer = pending.find((item) => isWithinPath(change.path, item.path));
        if (outer) {
          pending = pending.map((item) => (item === outer ? { ...item, after: getAtPath(after, item.path) } : item));
          continue;
        }
        // Earlier changes inside this one fold into it, with their first "before".
        const inner = pending.filter((item) => isWithinPath(item.path, change.path));
        const first =
          typeof change.before === "object" && change.before !== null
            ? inner.reduce(
                (value, item) => setAtPath(value, item.path.slice(change.path.length + 1), item.before),
                change.before
              )
            : change.before;
        pending = [...pending.filter((item) => !inner.includes(item)), { ...change, before: first }];
      }
      return {
        byCv: { ...state.byCv, [cvId]: pending.filter((item) => !isEqual(item.before, item.after)) },
      };
    }),

  prune: (cvId, content) =>
    set((state) => {
      const pending = state.byCv[cvId];
      if (!pending) return state;
      const valid = pending.filter((item) => isEqual(getAtPath(content, item.path), item.after));
      return valid.length === pending.length ? state : { byCv: { ...state.byCv, [cvId]: valid } };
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
