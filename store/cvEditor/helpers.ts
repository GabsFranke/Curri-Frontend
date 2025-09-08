/**
 * Helper utilities for the CV Editor store
 *
 * Key responsibilities:
 * - withActiveCV: Eliminates repetitive activeCvId boilerplate pattern
 * - Map utilities: Safe Map cloning for reactivity
 * - Warning utilities: Consistent error handling
 *
 * IMPORTANT: Never mutate Maps in place! Always create new Map instances
 * to ensure Zustand state changes propagate correctly.
 */

import { produce } from "immer";
import type {
  CVEditorStoreState,
  CVState,
  CVId,
  ActiveCVContext,
  WithActiveCVOptions,
} from "./types";

// ==================== MAP UTILITIES ====================

/**
 * Safely update a CV in the Map by creating a new Map instance
 * This ensures Zustand reactivity works correctly
 */
export function updateCvInMap(
  cvStates: Map<CVId, CVState>,
  cvId: CVId,
  updatedCvState: CVState
): Map<CVId, CVState> {
  const newMap = new Map(cvStates);
  newMap.set(cvId, updatedCvState);
  return newMap;
}

/**
 * Remove a CV from the Map by creating a new Map instance
 */
export function removeCvFromMap(
  cvStates: Map<CVId, CVState>,
  cvId: CVId
): Map<CVId, CVState> {
  const newMap = new Map(cvStates);
  newMap.delete(cvId);
  return newMap;
}

// ==================== WARNING UTILITIES ====================

/**
 * Safe console warning that can be controlled by environment
 */
export function safeWarn(message: string): void {
  if (process.env.NODE_ENV !== "test") {
    console.warn(`[CV Editor Store] ${message}`);
  }
}

// ==================== HISTORY UTILITIES ====================

/**
 * Reference to the history push function - will be set by historySlice
 * This allows helpers to trigger history without circular dependencies
 */
let historyPushFn: ((cvId: CVId, label?: string) => void) | null = null;

/**
 * Register the history push function from historySlice
 */
export function registerHistoryPush(
  pushFn: (cvId: CVId, label?: string) => void
): void {
  historyPushFn = pushFn;
}

// ==================== MAIN HELPER: withActiveCV ====================

/**
 * Eliminates the repetitive pattern of:
 * - Checking if activeCvId exists
 * - Getting CV state from Map
 * - Early return if missing
 * - Updating CV state safely
 *
 * Usage:
 * ```ts
 * updateStyleOverrides: (overrides) =>
 *   withActiveCV(get, set, (ctx) => {
 *     // Just the logic, no boilerplate
 *     const merged = mergeStyles(ctx.cvState.cv.style_overrides, overrides);
 *     ctx.setCvState(draft => {
 *       draft.cv.style_overrides = merged;
 *     });
 *     ctx.markDirty();
 *     ctx.bumpStyleRevision();
 *   }, { captureHistory: 'updateStyleOverrides' })
 * ```
 */
export function withActiveCV<T = void>(
  get: () => CVEditorStoreState,
  set: {
    (
      partial:
        | CVEditorStoreState
        | Partial<CVEditorStoreState>
        | ((
            state: CVEditorStoreState
          ) => CVEditorStoreState | Partial<CVEditorStoreState>),
      replace?: false | undefined
    ): void;
    (
      partial:
        | CVEditorStoreState
        | Partial<CVEditorStoreState>
        | ((
            state: CVEditorStoreState
          ) => CVEditorStoreState | Partial<CVEditorStoreState>),
      replace: true
    ): void;
  },
  fn: (ctx: ActiveCVContext) => T,
  opts: WithActiveCVOptions<T> = {}
): T | undefined {
  const { defaultValue, warn = true, captureHistory } = opts;
  const state = get();

  // Guard: No active CV
  if (!state.activeCvId) {
    if (warn) {
      safeWarn("No active CV selected");
    }
    return defaultValue;
  }

  // Guard: CV not found in Map
  const cvState = state.cvStates.get(state.activeCvId);
  if (!cvState) {
    if (warn) {
      safeWarn(`CV state not found for ID: ${state.activeCvId}`);
    }
    return defaultValue;
  }

  const cvId = state.activeCvId;

  // Create context object with helper functions
  const context: ActiveCVContext = {
    id: cvId,
    cvState,

    /**
     * Update the CV state using Immer produce
     * Automatically handles Map cloning for reactivity
     */
    setCvState: (updater) => {
      set((state: CVEditorStoreState) => {
        const currentCvState = state.cvStates.get(cvId);
        if (!currentCvState) return state;

        const updatedCvState = produce(currentCvState, updater);
        return {
          ...state,
          cvStates: updateCvInMap(state.cvStates, cvId, updatedCvState),
        };
      });
    },

    /**
     * Push to history if history system is available
     */
    pushHistory: (label) => {
      if (historyPushFn) {
        historyPushFn(cvId, label);
      }
    },

    /**
     * Mark the CV as dirty (has unsaved changes)
     */
    markDirty: () => {
      context.setCvState((draft) => {
        draft.isDirty = true;
      });
    },

    /**
     * Bump the style revision for reactivity tracking
     * Should be called when style-affecting changes occur
     */
    bumpStyleRevision: () => {
      context.setCvState((draft) => {
        draft.styleRevision = (draft.styleRevision || 0) + 1;
      });
    },
  };

  // Capture history before executing if requested
  if (captureHistory && historyPushFn) {
    const label =
      typeof captureHistory === "string" ? captureHistory : undefined;
    historyPushFn(cvId, label);
  }

  // Execute the callback with the context
  return fn(context);
}

// ==================== SIMPLE CV GETTERS ====================

/**
 * Get active CV state without the full withActiveCV overhead
 * Useful for selectors that just need to read data
 */
export function getActiveCvState(state: CVEditorStoreState): CVState | null {
  if (!state.activeCvId) return null;
  return state.cvStates.get(state.activeCvId) || null;
}

/**
 * Get any CV state by ID
 */
export function getCvState(
  state: CVEditorStoreState,
  cvId: CVId
): CVState | null {
  return state.cvStates.get(cvId) || null;
}
