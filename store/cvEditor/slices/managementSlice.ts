/**
 * Management Slice - CV Lifecycle and Active ID Management
 *
 * Responsibilities:
 * - initializeCV: Add new CV to cvStates Map
 * - cleanupCV: Remove CV from Map and handle fallback active ID
 * - setActiveCvId: Set active CV with validation
 */

import type { CVMetadata } from "@/types/style.types";
import type {
  CVEditorStoreState,
  ManagementSlice,
  SliceCreator,
  CVState,
  CVId,
} from "../types";
import { updateCvInMap, removeCvFromMap } from "../helpers";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";

/**
 * Safely clone a CVMetadata object, handling non-serializable properties
 * like Date objects and potentially problematic nested objects
 * (Copied from original store to maintain exact behavior)
 */
const safeCloneCV = (cv: CVMetadata): CVMetadata => {
  try {
    // First, try structuredClone with a safe version
    const safeCV: Partial<CVMetadata> = {
      ...cv,
      // Convert Date objects to strings then back to Dates
      created_at: new Date(cv.created_at),
      updated_at: new Date(cv.updated_at),
      // Ensure style_overrides is safely cloneable
      style_overrides: cv.style_overrides
        ? JSON.parse(JSON.stringify(cv.style_overrides))
        : undefined,
      // Ensure section_visibility is safely cloneable
      section_visibility: cv.section_visibility
        ? { ...cv.section_visibility }
        : undefined,
      // Handle preview_content safely
      preview_content: cv.preview_content
        ? JSON.parse(JSON.stringify(cv.preview_content))
        : undefined,
      // Remove or clone the template relation safely
      template: cv.template
        ? {
            ...cv.template,
            created_at: new Date(cv.template.created_at),
            updated_at: new Date(cv.template.updated_at),
            style_variables: JSON.parse(
              JSON.stringify(cv.template.style_variables)
            ),
          }
        : undefined,
    };

    return safeCV as CVMetadata;
  } catch (error) {
    // Fallback: use JSON parse/stringify (loses Date objects but ensures serializability)
    console.warn("structuredClone failed, falling back to JSON clone:", error);
    const jsonString = JSON.stringify(cv, (key, value) => {
      // Handle Date objects during serialization
      if (value instanceof Date) {
        return value.toISOString();
      }
      return value;
    });

    const cloned = JSON.parse(jsonString);

    // Restore Date objects
    return {
      ...cloned,
      created_at: new Date(cloned.created_at),
      updated_at: new Date(cloned.updated_at),
      template: cloned.template
        ? {
            ...cloned.template,
            created_at: new Date(cloned.template.created_at),
            updated_at: new Date(cloned.template.updated_at),
          }
        : undefined,
    } as CVMetadata;
  }
};

/**
 * Create initial CV state for a new CV
 * (Copied from original store to maintain exact behavior)
 */
const createInitialCVState = (cv: CVMetadata): CVState => ({
  cv,
  originalCV: safeCloneCV(cv),
  isDirty: false,
  isSaving: false,
  lastSaved: null,
  error: null,
  styleRevision: 0,
  history: {
    past: [],
    present: {
      styleOverrides: cv.style_overrides || {},
      sectionVisibility: {
        ...DEFAULT_SECTION_VISIBILITY,
        ...cv.section_visibility,
      },
      timestamp: new Date(),
    },
    future: [],
    maxSize: 50,
  },
  batchingUpdates: false,
});

/**
 * Management slice creator
 */
export const createManagementSlice: SliceCreator<ManagementSlice> = (
  set,
  _get
) =>
  ({
    // ==================== INITIAL STATE ====================
    cvStates: new Map(),
    activeCvId: null,

    // ==================== MANAGEMENT ACTIONS ====================

    setActiveCvId: (cvId: CVId | null) =>
      set((state: CVEditorStoreState) => ({
        ...state,
        activeCvId: cvId,
      })),

    initializeCV: (cv: CVMetadata) =>
      set((state: CVEditorStoreState) => {
        // Create or update CV state
        const existingState = state.cvStates.get(cv.id);
        let newCvStates = state.cvStates;

        if (!existingState || existingState.cv.updated_at !== cv.updated_at) {
          newCvStates = updateCvInMap(
            state.cvStates,
            cv.id,
            createInitialCVState(cv)
          );
        }

        return {
          ...state,
          cvStates: newCvStates,
          activeCvId: cv.id,
        };
      }),

    cleanupCV: (cvId: CVId) =>
      set((state: CVEditorStoreState) => {
        const newCvStates = removeCvFromMap(state.cvStates, cvId);

        let newActiveCvId = state.activeCvId;
        if (state.activeCvId === cvId) {
          // Find a fallback active CV or set to null
          const remainingIds = Array.from(newCvStates.keys());
          newActiveCvId =
            remainingIds.length > 0
              ? remainingIds[remainingIds.length - 1]
              : null;
        }

        return {
          ...state,
          cvStates: newCvStates,
          activeCvId: newActiveCvId,
        };
      }),
  } as ManagementSlice);
