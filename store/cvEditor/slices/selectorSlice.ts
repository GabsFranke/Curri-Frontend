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
import { mergeStyles } from "@/utils/styleUtils";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";

const EMPTY_STYLES: Partial<IStyleVariables> = {};

export const createSelectorSlice: SliceCreator<SelectorSlice> = (set, get) =>
  ({
    // ==================== SELECTOR ACTIONS ====================

    getActiveCVState: (): CVState | null => {
      const state = get();
      return getActiveCvState(state);
    },

    getEffectiveStyles: (): Partial<IStyleVariables> => {
      const state = get();
      const cvState = getActiveCvState(state);
      if (!cvState) return EMPTY_STYLES;

      const baseStyles = cvState.cv?.template?.style_variables || {};
      const overrides = cvState.cv?.style_overrides || {};

      // Deep merge for accurate style representation
      return mergeStyles(JSON.parse(JSON.stringify(baseStyles)), overrides);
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
