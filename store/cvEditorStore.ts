import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { subscribeWithSelector } from "zustand/middleware";
import {
  CVMetadata,
  IStyleVariables,
  CVSectionVisibility,
  DEFAULT_SECTION_VISIBILITY,
} from "@/types/style.types";
import { mergeStyles } from "@/utils/styleUtils";

const EMPTY_STYLES: Partial<IStyleVariables> = {};

/**
 * Safely clone a CVMetadata object, handling non-serializable properties
 * like Date objects and potentially problematic nested objects
 */
const safeCloneCV = (cv: CVMetadata): CVMetadata => {
  try {
    // First, try structuredClone with a safe version
    const safeCV: any = {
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

// ==================== TYPES ====================

interface CVEditorHistoryEntry {
  styleOverrides: Partial<IStyleVariables>;
  sectionVisibility: CVSectionVisibility;
  timestamp: Date;
}

// Per-CV state that gets stored in the map
interface CVEditorCVState {
  // Core CV data
  cv: CVMetadata;
  originalCV: CVMetadata; // For dirty checking

  // Editor state
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
  error: string | null;

  // Style change tracking for reactivity
  styleRevision: number;

  // History for undo/redo (per CV)
  history: {
    past: CVEditorHistoryEntry[];
    present: CVEditorHistoryEntry | null;
    future: CVEditorHistoryEntry[];
    maxSize: number;
  };

  // Performance optimization flags
  batchingUpdates: boolean;
}

// Global editor state
interface CVEditorState {
  // Multi-CV state management
  cvStates: Map<string, CVEditorCVState>;
  activeCvId: string | null;

  // Global auto-save configuration

  // Global UI state
  expandedSections: string[];
  showResetDialog: boolean;
  showTemplateDialog: boolean;
  selectedTemplate: string | null;
}

interface CVEditorActions {
  // Multi-CV management
  setActiveCvId: (cvId: string | null) => void;
  initializeCV: (cv: CVMetadata) => void;
  cleanupCV: (cvId: string) => void;

  // Core actions (work on active CV)
  updateStyleOverrides: (overrides: Partial<IStyleVariables>) => void;
  updateSectionVisibility: (visibility: CVSectionVisibility) => void;
  switchTemplate: (templateId: string) => void;
  resetToDefaults: () => void;

  // Batch updates for performance
  batchUpdate: (updates: () => void) => void;

  // History actions (work on active CV)
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;

  // Async actions (work on active CV)
  saveCV: (
    showSnackbar: (message: string, severity: "success" | "error") => void,
    onSave?: (cv: CVMetadata) => Promise<void>
  ) => Promise<void>;

  // UI actions
  setError: (error: string | null) => void;
  clearError: () => void;
  toggleSection: (sectionId: string) => void;
  setShowResetDialog: (show: boolean) => void;
  setShowTemplateDialog: (show: boolean) => void;
  setSelectedTemplate: (templateId: string | null) => void;

  // Auto-save configuration

  // Computed selectors (work on active CV)
  getActiveCVState: () => CVEditorCVState | null;
  getEffectiveStyles: () => Partial<IStyleVariables>;
  getCurrentSectionVisibility: () => CVSectionVisibility;
  canUndo: () => boolean;
  canRedo: () => boolean;
  hasUnsavedChanges: () => boolean;

  // Multi-CV queries
  getCVState: (cvId: string) => CVEditorCVState | null;
  hasUnsavedChangesForCV: (cvId: string) => boolean;
  getAllCVsWithUnsavedChanges: () => string[];
}

type CVEditorStore = CVEditorState & CVEditorActions;

// ==================== STORE IMPLEMENTATION ====================

// Helper function to create initial CV state
const createInitialCVState = (cv: CVMetadata): CVEditorCVState => ({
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

export const useCVEditorStore = create<CVEditorStore>()(
  persist(
    subscribeWithSelector(
      immer((set, get) => ({
        // ==================== INITIAL STATE ====================
        cvStates: new Map<string, CVEditorCVState>(),
        activeCvId: null,
        expandedSections: ["section-visibility", "style-customization"],
        showResetDialog: false,
        showTemplateDialog: false,
        selectedTemplate: null,

        // ==================== MULTI-CV MANAGEMENT ====================

        setActiveCvId: (cvId: string | null) =>
          set((state) => {
            state.activeCvId = cvId;
          }),

        initializeCV: (cv: CVMetadata) =>
          set((state) => {
            // Create or update CV state
            const existingState = state.cvStates.get(cv.id);
            if (
              !existingState ||
              existingState.cv.updated_at !== cv.updated_at
            ) {
              state.cvStates.set(cv.id, createInitialCVState(cv));
            }
            state.activeCvId = cv.id;
          }),

        cleanupCV: (cvId: string) =>
          set((state) => {
            state.cvStates.delete(cvId);
            if (state.activeCvId === cvId) {
              state.activeCvId = null;
            }
          }),

        // ==================== CORE ACTIONS ====================

        updateStyleOverrides: (overrides: Partial<IStyleVariables>) =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState || cvState.batchingUpdates) return;

            // Add to history if not batching
            if (cvState.history.present) {
              cvState.history.past.push({
                ...cvState.history.present,
                timestamp: new Date(),
              });

              // Limit history size
              if (cvState.history.past.length > cvState.history.maxSize) {
                cvState.history.past.shift();
              }
            }

            // Merge the partial overrides with existing overrides using the existing utility
            const currentOverrides = cvState.cv.style_overrides || {};

            // Use the existing mergeStyles utility to properly deep merge
            // We merge: currentOverrides (existing) + overrides (new partial)
            const finalOverrides = mergeStyles(
              JSON.parse(JSON.stringify(currentOverrides)),
              overrides
            );

            // Ensure we create a new reference for the style overrides to trigger reactivity
            cvState.cv = {
              ...cvState.cv,
              style_overrides: finalOverrides,
            };

            // Increment style revision for reactivity tracking
            cvState.styleRevision = (cvState.styleRevision || 0) + 1;

            cvState.history.present = {
              styleOverrides: finalOverrides,
              sectionVisibility:
                cvState.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            cvState.history.future = []; // Clear future on new change
            cvState.isDirty = true;
            cvState.error = null;
          }),

        updateSectionVisibility: (visibility: CVSectionVisibility) =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState || cvState.batchingUpdates) return;

            // Add to history if not batching
            if (cvState.history.present) {
              cvState.history.past.push({
                ...cvState.history.present,
                timestamp: new Date(),
              });

              // Limit history size
              if (cvState.history.past.length > cvState.history.maxSize) {
                cvState.history.past.shift();
              }
            }

            // Update state with new reference
            cvState.cv = {
              ...cvState.cv,
              section_visibility: visibility,
            };

            // Increment style revision for reactivity tracking
            cvState.styleRevision = (cvState.styleRevision || 0) + 1;

            cvState.history.present = {
              styleOverrides: cvState.cv.style_overrides || {},
              sectionVisibility: visibility,
              timestamp: new Date(),
            };
            cvState.history.future = []; // Clear future on new change
            cvState.isDirty = true;
            cvState.error = null;
          }),

        switchTemplate: (templateId: string) =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState) return;

            // Add to history
            if (cvState.history.present) {
              cvState.history.past.push({
                ...cvState.history.present,
                timestamp: new Date(),
              });
            }

            // Update template
            cvState.cv.template_id = templateId;
            // Note: You might want to reset some overrides when switching templates

            cvState.history.present = {
              styleOverrides: cvState.cv.style_overrides || {},
              sectionVisibility:
                cvState.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            cvState.history.future = [];
            cvState.isDirty = true;
            state.selectedTemplate = null;
            state.showTemplateDialog = false;
          }),

        resetToDefaults: () =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState) return;

            // Add to history
            if (cvState.history.present) {
              cvState.history.past.push({
                ...cvState.history.present,
                timestamp: new Date(),
              });
            }

            // Reset overrides
            cvState.cv.style_overrides = {};
            cvState.history.present = {
              styleOverrides: EMPTY_STYLES,
              sectionVisibility:
                cvState.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            cvState.history.future = [];
            cvState.isDirty = true;
            state.showResetDialog = false;
          }),

        // ==================== BATCH UPDATES ====================

        batchUpdate: (updates: () => void) =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState) return;

            cvState.batchingUpdates = true;
            // Execute updates
            updates();
            cvState.batchingUpdates = false;

            // Mark as dirty
            cvState.isDirty = true;
          }),

        // ==================== HISTORY ACTIONS ====================

        undo: () =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState || cvState.history.past.length === 0) return;

            const previous =
              cvState.history.past[cvState.history.past.length - 1];
            const newPast = cvState.history.past.slice(0, -1);

            // Move current to future
            if (cvState.history.present) {
              cvState.history.future.unshift(cvState.history.present);
            }

            // Apply previous state
            cvState.cv.style_overrides = previous.styleOverrides;
            cvState.cv.section_visibility = previous.sectionVisibility;

            // Update history
            cvState.history.past = newPast;
            cvState.history.present = previous;

            cvState.isDirty = true;
          }),

        redo: () =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState || cvState.history.future.length === 0) return;

            const next = cvState.history.future[0];
            const newFuture = cvState.history.future.slice(1);

            // Move current to past
            if (cvState.history.present) {
              cvState.history.past.push(cvState.history.present);
            }

            // Apply next state
            cvState.cv.style_overrides = next.styleOverrides;
            cvState.cv.section_visibility = next.sectionVisibility;

            // Update history
            cvState.history.future = newFuture;
            cvState.history.present = next;

            cvState.isDirty = true;
          }),

        clearHistory: () =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (!cvState) return;

            cvState.history.past = [];
            cvState.history.future = [];
          }),

        // ==================== ASYNC ACTIONS ====================

        saveCV: async (showSnackbar, onSave) => {
          const state = get();
          if (!state.activeCvId) return;
          const cvState = state.cvStates.get(state.activeCvId);
          if (!cvState || cvState.isSaving) return;

          set((draft) => {
            const draftCvState = draft.cvStates.get(state.activeCvId!);
            if (draftCvState) {
              draftCvState.isSaving = true;
              draftCvState.error = null;
            }
          });

          try {
            if (onSave) {
              const effectiveStyles = get().getEffectiveStyles();
              const cvToSave = {
                ...cvState.cv,
                style_overrides: effectiveStyles,
              };
              await onSave(cvToSave);
            }

            set((draft) => {
              const draftCvState = draft.cvStates.get(state.activeCvId!);
              if (draftCvState) {
                draftCvState.isDirty = false;
                draftCvState.isSaving = false;
                draftCvState.lastSaved = new Date();
                draftCvState.originalCV = safeCloneCV(draftCvState.cv);
              }
            });
            showSnackbar("CV saved successfully", "success");
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Failed to save changes";

            // Log the failing object for debugging
            console.error(
              "Failed to save CV. Data:",
              cvState.cv,
              "Error:",
              error
            );

            set((draft) => {
              const draftCvState = draft.cvStates.get(state.activeCvId!);
              if (draftCvState) {
                draftCvState.isSaving = false;
                draftCvState.error = errorMessage;
              }
            });
            showSnackbar("Failed to save CV", "error");
            throw error;
          }
        },

        // ==================== UI ACTIONS ====================

        setError: (error: string | null) =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (cvState) {
              cvState.error = error;
            }
          }),

        clearError: () =>
          set((state) => {
            if (!state.activeCvId) return;
            const cvState = state.cvStates.get(state.activeCvId);
            if (cvState) {
              cvState.error = null;
            }
          }),

        toggleSection: (sectionId: string) =>
          set((state) => {
            const index = state.expandedSections.indexOf(sectionId);
            if (index === -1) {
              state.expandedSections.push(sectionId);
            } else {
              state.expandedSections.splice(index, 1);
            }
          }),

        setShowResetDialog: (show: boolean) =>
          set((state) => {
            state.showResetDialog = show;
          }),

        setShowTemplateDialog: (show: boolean) =>
          set((state) => {
            state.showTemplateDialog = show;
          }),

        setSelectedTemplate: (templateId: string | null) =>
          set((state) => {
            state.selectedTemplate = templateId;
          }),

        // ==================== COMPUTED SELECTORS ====================

        getActiveCVState: (): CVEditorCVState | null => {
          const state = get();
          if (!state.activeCvId) return null;
          return state.cvStates.get(state.activeCvId) || null;
        },

        getEffectiveStyles: (): Partial<IStyleVariables> => {
          const state = get();
          if (!state.activeCvId) return EMPTY_STYLES;
          const cvState = state.cvStates.get(state.activeCvId);
          if (!cvState) return EMPTY_STYLES;

          const baseStyles = cvState.cv?.template?.style_variables || {};
          const overrides = cvState.cv?.style_overrides || {};

          // Deep merge for accurate style representation
          return mergeStyles(JSON.parse(JSON.stringify(baseStyles)), overrides);
        },

        getCurrentSectionVisibility: (): CVSectionVisibility => {
          const state = get();
          if (!state.activeCvId) return DEFAULT_SECTION_VISIBILITY;
          const cvState = state.cvStates.get(state.activeCvId);
          return cvState?.cv?.section_visibility || DEFAULT_SECTION_VISIBILITY;
        },

        canUndo: (): boolean => {
          const state = get();
          if (!state.activeCvId) return false;
          const cvState = state.cvStates.get(state.activeCvId);
          return cvState ? cvState.history.past.length > 0 : false;
        },

        canRedo: (): boolean => {
          const state = get();
          if (!state.activeCvId) return false;
          const cvState = state.cvStates.get(state.activeCvId);
          return cvState ? cvState.history.future.length > 0 : false;
        },

        hasUnsavedChanges: (): boolean => {
          const state = get();
          if (!state.activeCvId) return false;
          const cvState = state.cvStates.get(state.activeCvId);
          return cvState ? cvState.isDirty : false;
        },

        // ==================== MULTI-CV QUERIES ====================

        getCVState: (cvId: string): CVEditorCVState | null => {
          const state = get();
          return state.cvStates.get(cvId) || null;
        },

        hasUnsavedChangesForCV: (cvId: string): boolean => {
          const state = get();
          const cvState = state.cvStates.get(cvId);
          return cvState ? cvState.isDirty : false;
        },

        getAllCVsWithUnsavedChanges: (): string[] => {
          const state = get();
          const result: string[] = [];
          state.cvStates.forEach((cvState, cvId) => {
            if (cvState.isDirty) {
              result.push(cvId);
            }
          });
          return result;
        },
      }))
    ),
    {
      name: "cv-editor-storage",
      partialize: (state) => ({
        // Only persist UI preferences and global settings, not CV data
        expandedSections: state.expandedSections,
        // Note: cvStates and activeCvId are not persisted to avoid stale data
      }),
    }
  )
);

// ==================== CONVENIENCE HOOKS ====================

/**
 * Hook for accessing CV editor state with optimized selectors (works with active CV)
 */
export const useCVEditor = () => {
  // Use individual selectors to avoid object creation issues
  const activeCvId = useCVEditorStore((state) => state.activeCvId);
  const cv = useCVEditorStore((state) => {
    if (!state.activeCvId) return null;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.cv || null;
  });
  const isDirty = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.isDirty || false;
  });
  const isSaving = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.isSaving || false;
  });
  const lastSaved = useCVEditorStore((state) => {
    if (!state.activeCvId) return null;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.lastSaved || null;
  });
  const error = useCVEditorStore((state) => {
    if (!state.activeCvId) return null;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.error || null;
  });
  const styleRevision = useCVEditorStore((state) => {
    if (!state.activeCvId) return 0;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.styleRevision || 0;
  });

  // Actions (these are stable references)
  const setActiveCvId = useCVEditorStore((state) => state.setActiveCvId);
  const initializeCV = useCVEditorStore((state) => state.initializeCV);
  const cleanupCV = useCVEditorStore((state) => state.cleanupCV);
  const updateStyleOverrides = useCVEditorStore(
    (state) => state.updateStyleOverrides
  );
  const updateSectionVisibility = useCVEditorStore(
    (state) => state.updateSectionVisibility
  );
  const switchTemplate = useCVEditorStore((state) => state.switchTemplate);
  const resetToDefaults = useCVEditorStore((state) => state.resetToDefaults);
  const undo = useCVEditorStore((state) => state.undo);
  const redo = useCVEditorStore((state) => state.redo);
  const saveCV = useCVEditorStore((state) => state.saveCV);
  const clearError = useCVEditorStore((state) => state.clearError);

  // Computed values
  const canUndo = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState ? cvState.history.past.length > 0 : false;
  });
  const canRedo = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState ? cvState.history.future.length > 0 : false;
  });
  const effectiveStyles = useCVEditorStore((state) => {
    if (!state.activeCvId) return EMPTY_STYLES;
    const cvState = state.cvStates.get(state.activeCvId);
    // Include styleRevision to ensure reactivity
    // const revision = cvState?.styleRevision || 0;
    return cvState?.cv?.style_overrides || EMPTY_STYLES;
  });
  const sectionVisibility = useCVEditorStore((state) => {
    if (!state.activeCvId) return DEFAULT_SECTION_VISIBILITY;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.cv?.section_visibility || DEFAULT_SECTION_VISIBILITY;
  });
  const hasUnsavedChanges = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.isDirty || false;
  });

  return {
    // State
    activeCvId,
    cv,
    isDirty,
    isSaving,
    lastSaved,
    error,
    styleRevision,

    // History
    canUndo,
    canRedo,

    // Actions
    setActiveCvId,
    initializeCV,
    cleanupCV,
    updateStyleOverrides,
    updateSectionVisibility,
    switchTemplate,
    resetToDefaults,
    undo,
    redo,
    saveCV,
    clearError,

    // Computed
    effectiveStyles,
    sectionVisibility,
    hasUnsavedChanges,
  };
};

/**
 * Hook for accessing only UI state (prevents unnecessary re-renders)
 */
export const useCVEditorUI = () => {
  // Use individual selectors to avoid object creation issues
  const expandedSections = useCVEditorStore((state) => state.expandedSections);
  const showResetDialog = useCVEditorStore((state) => state.showResetDialog);
  const showTemplateDialog = useCVEditorStore(
    (state) => state.showTemplateDialog
  );
  const selectedTemplate = useCVEditorStore((state) => state.selectedTemplate);

  // Actions (stable references)
  const toggleSection = useCVEditorStore((state) => state.toggleSection);
  const setShowResetDialog = useCVEditorStore(
    (state) => state.setShowResetDialog
  );
  const setShowTemplateDialog = useCVEditorStore(
    (state) => state.setShowTemplateDialog
  );
  const setSelectedTemplate = useCVEditorStore(
    (state) => state.setSelectedTemplate
  );

  return {
    expandedSections,
    showResetDialog,
    showTemplateDialog,
    selectedTemplate,
    toggleSection,
    setShowResetDialog,
    setShowTemplateDialog,
    setSelectedTemplate,
  };
};

/**
 * Hook for accessing only save state (for save indicators) - works with active CV
 */
export const useCVEditorSaveState = () => {
  // Use individual selectors to avoid object creation issues
  const isDirty = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.isDirty || false;
  });
  const isSaving = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.isSaving || false;
  });
  const lastSaved = useCVEditorStore((state) => {
    if (!state.activeCvId) return null;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.lastSaved || null;
  });
  const hasUnsavedChanges = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.isDirty || false;
  });

  return {
    isDirty,
    isSaving,
    lastSaved,
    hasUnsavedChanges,
  };
};
