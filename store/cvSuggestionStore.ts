import { create } from "zustand";
import { getAtPath, hasText, rewrittenLines, type CvFieldChange } from "@/lib/cvDiff";

/**
 * Curri's rewrites of a CV's lines, shown as tracked changes on the page
 * until the user accepts or undoes them. One entry per rewritten line; the
 * path is its id. A suggestion holds only while the CV still has its
 * `after` text at its path.
 *
 * A CV Curri is writing (it made the CV in this run, or the CV was blank)
 * gets no suggestions: its sections appear as Curri writes them.
 */
export interface CvSuggestionState {
  byCv: Record<string, CvFieldChange[]>;
  /** CVs Curri is writing in the current run. */
  writing: Record<string, true>;
  /** Records an agent update of a CV's content (before and after the update). */
  record: (cvId: string, before: unknown, after: unknown) => void;
  /** Curri is writing this CV (FOCUS_CV, or a tailor that starts on a new CV). */
  markWriting: (cvId: string) => void;
  /** The run that was writing this CV ended. */
  endWriting: (cvId: string) => void;
  /** Drops the suggestions whose path no longer holds their `after` text in `content`. */
  prune: (cvId: string, content: unknown) => void;
  /** Drops one suggestion (accepted or undone). */
  resolve: (cvId: string, path: string) => void;
  clear: (cvId: string) => void;
}

export const useCvSuggestionStore = create<CvSuggestionState>((set) => ({
  byCv: {},
  writing: {},

  record: (cvId, before, after) =>
    set((state) => {
      if (state.writing[cvId]) return state;
      // A blank CV is being written, not rewritten.
      if (!hasText(before)) return { writing: { ...state.writing, [cvId]: true } };
      let pending = state.byCv[cvId] ?? [];
      for (const change of rewrittenLines(before, after)) {
        // A line Curri rewrites again keeps its first text.
        const earlier = pending.find((item) => item.path === change.path);
        pending = [
          ...pending.filter((item) => item !== earlier),
          earlier ? { ...change, before: earlier.before } : change,
        ];
      }
      return { byCv: { ...state.byCv, [cvId]: pending.filter((item) => item.before !== item.after) } };
    }),

  markWriting: (cvId) =>
    set((state) => (state.writing[cvId] ? state : { writing: { ...state.writing, [cvId]: true } })),

  endWriting: (cvId) =>
    set((state) => {
      if (!state.writing[cvId]) return state;
      const { [cvId]: _ended, ...rest } = state.writing;
      return { writing: rest };
    }),

  prune: (cvId, content) =>
    set((state) => {
      const pending = state.byCv[cvId];
      if (!pending) return state;
      const valid = pending.filter((item) => getAtPath(content, item.path) === item.after);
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
