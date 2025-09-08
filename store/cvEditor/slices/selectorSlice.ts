/**
 * Selector Slice - Computed values and queries
 *
 * Responsibilities:
 * - getActiveCVState: Get active CV state
 * - getEffectiveStyles: Compute effective styles from template + overrides
 * - getCurrentSectionVisibility: Get section visibility
 * - canUndo/canRedo: History state checks
 * - hasUnsavedChanges: Dirty state check
 * - Multi-CV queries
 */

import type { IStyleVariables, CVSectionVisibility } from "@/types/style.types";
import type { SelectorSlice, SliceCreator, CVState, CVId } from "../types";
import { getActiveCvState, getCvState } from "../helpers";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";
import { mergeStyles } from "@/utils/styleUtils";

const EMPTY_STYLES: IStyleVariables = {} as IStyleVariables;

// Cache for memoizing getEffectiveStyles results
let effectiveStylesCache: {
  templateStyles: IStyleVariables | null;
  overrides: Partial<IStyleVariables> | null;
  result: IStyleVariables | null;
} = {
  templateStyles: null,
  overrides: null,
  result: null,
};

export const createSelectorSlice: SliceCreator<SelectorSlice> = (set, get) =>
  ({
    // ==================== SELECTOR ACTIONS ====================

    getActiveCVState: (): CVState | null => {
      const state = get();
      return getActiveCvState(state);
    },

    getEffectiveStyles: (): IStyleVariables => {
      const state = get();
      const cvState = getActiveCvState(state);
      if (!cvState) {
        // Return stable empty styles if no CV state - this should rarely happen
        return EMPTY_STYLES;
      }

      const templateStyles = (cvState.cv?.template?.style_variables ||
        {}) as IStyleVariables;
      const overrides = cvState.cv?.style_overrides || {};

      // Check if we can use cached result
      if (
        effectiveStylesCache.result &&
        JSON.stringify(effectiveStylesCache.templateStyles) ===
          JSON.stringify(templateStyles) &&
        JSON.stringify(effectiveStylesCache.overrides) ===
          JSON.stringify(overrides)
      ) {
        return effectiveStylesCache.result;
      }

      // Template styles ARE the base/defaults - apply user overrides on top
      // Deep merge the template styles with user overrides
      const result = mergeStyles(templateStyles, overrides);

      // Cache the result
      effectiveStylesCache = {
        templateStyles: structuredClone(templateStyles),
        overrides: structuredClone(overrides),
        result: structuredClone(result),
      };

      return result;
    },

    getCurrentSectionVisibility: (): CVSectionVisibility => {
      const state = get();
      const cvState = getActiveCvState(state);
      return cvState?.cv?.section_visibility || DEFAULT_SECTION_VISIBILITY;
    },

    canUndo: (): boolean => {
      const state = get();
      const cvState = getActiveCvState(state);
      return cvState ? cvState.history.past.length > 0 : false;
    },

    canRedo: (): boolean => {
      const state = get();
      const cvState = getActiveCvState(state);
      return cvState ? cvState.history.future.length > 0 : false;
    },

    hasUnsavedChanges: (): boolean => {
      const state = get();
      const cvState = getActiveCvState(state);
      return cvState ? cvState.isDirty : false;
    },

    getCVState: (cvId: CVId): CVState | null => {
      const state = get();
      return getCvState(state, cvId);
    },

    hasUnsavedChangesForCV: (cvId: CVId): boolean => {
      const state = get();
      const cvState = getCvState(state, cvId);
      return cvState ? cvState.isDirty : false;
    },

    getAllCVsWithUnsavedChanges: (): CVId[] => {
      const state = get();
      const result: CVId[] = [];
      state.cvStates.forEach((cvState, cvId) => {
        if (cvState.isDirty) {
          result.push(cvId);
        }
      });
      return result;
    },
  } as SelectorSlice);
