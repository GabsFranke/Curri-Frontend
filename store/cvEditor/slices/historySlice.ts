/**
 * History Slice - Undo/Redo and Batch Operations
 *
 * Responsibilities:
 * - undo: Move current state to future, pop from past
 * - redo: Move current state to past, pop from future
 * - clearHistory: Clear past/future stacks
 * - batchUpdate: Execute multiple updates as single history entry
 */

import type {
  CVEditorStoreState,
  HistorySlice,
  SliceCreator,
  CVId,
} from "../types";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";
import { withActiveCV, registerHistoryPush } from "../helpers";

/**
 * Internal history push function - will be registered with helpers
 */
function pushHistory(
  get: () => CVEditorStoreState,
  set: Parameters<SliceCreator<HistorySlice>>[0],
  _cvId: CVId,
  _label?: string
): void {
  withActiveCV(
    get,
    set,
    (ctx) => {
      const { cvState, setCvState } = ctx;
      const { history } = cvState;

      // Don't push if batching updates
      if (cvState.batchingUpdates) return;

      // Create a new history entry from the current state
      const newEntry = {
        styleOverrides: cvState.cv.style_overrides || {},
        sectionVisibility:
          cvState.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
        timestamp: new Date(),
      };

      // Push the current state to the past
      const newPast = [...history.past, history.present!].slice(
        -history.maxSize
      );

      setCvState((draft) => {
        draft.history.past = newPast;
        draft.history.present = newEntry;
        draft.history.future = []; // Clear future on new change
      });
    },
    { warn: false } // Don't warn if no active CV, just do nothing
  );
}

/**
 * History slice creator
 */
export const createHistorySlice: SliceCreator<HistorySlice> = (set, get) => {
  // Register our history push function with helpers
  registerHistoryPush((cvId, label) => pushHistory(get, set, cvId, label));

  return {
    // ==================== HISTORY ACTIONS ====================

    undo: () =>
      withActiveCV(get, set, (ctx) => {
        const { cvState, setCvState } = ctx;
        const { history } = cvState;

        if (history.past.length === 0) return;

        const previous = history.past[history.past.length - 1];
        const newPast = history.past.slice(0, -1);

        setCvState((draft) => {
          // Move current to future
          if (history.present) {
            draft.history.future.unshift(history.present);
          }

          // Apply previous state
          draft.cv.style_overrides = previous.styleOverrides;
          draft.cv.section_visibility = previous.sectionVisibility;

          // Update history
          draft.history.past = newPast;
          draft.history.present = previous;

          // Mark as dirty and bump revision
          draft.isDirty = true;
          draft.styleRevision = (draft.styleRevision || 0) + 1;
        });
      }),

    redo: () =>
      withActiveCV(get, set, (ctx) => {
        const { cvState, setCvState } = ctx;
        const { history } = cvState;

        if (history.future.length === 0) return;

        const next = history.future[0];
        const newFuture = history.future.slice(1);

        setCvState((draft) => {
          // Move current to past
          if (history.present) {
            draft.history.past.push(history.present);
          }

          // Apply next state
          draft.cv.style_overrides = next.styleOverrides;
          draft.cv.section_visibility = next.sectionVisibility;

          // Update history
          draft.history.future = newFuture;
          draft.history.present = next;

          // Mark as dirty and bump revision
          draft.isDirty = true;
          draft.styleRevision = (draft.styleRevision || 0) + 1;
        });
      }),

    clearHistory: () =>
      withActiveCV(get, set, (ctx) => {
        ctx.setCvState((draft) => {
          draft.history.past = [];
          draft.history.future = [];
        });
      }),

    batchUpdate: (updates: () => void) =>
      withActiveCV(get, set, (ctx) => {
        // Set batching flag
        ctx.setCvState((draft) => {
          draft.batchingUpdates = true;
        });

        // Execute updates
        try {
          updates();
        } finally {
          // Unset batching flag and push history
          ctx.setCvState((draft) => {
            draft.batchingUpdates = false;
          });
          // Manually push history after batch operation
          ctx.pushHistory("batchUpdate");
        }
      }),
  } as HistorySlice;
};
