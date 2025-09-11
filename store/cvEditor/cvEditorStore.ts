/**
 * CV Editor Store - Refactored with Slice Architecture
 *
 * This is the main entry point that composes all slices together.
 * The store maintains the same API surface as the monolithic version
 * but is now organized into focused, maintainable slices.
 *
 * Architecture:
 * - Management: CV lifecycle and active ID operations
 * - History: Undo/redo and batch operations
 * - CVState: Core CV data operations
 * - UI: Global UI state management
 * - Persistence: Save/load operations
 * - Selectors: Computed values and queries
 *
 * Benefits:
 * - Eliminates repetitive activeCvId boilerplate using withActiveCV helper
 * - Clean separation of concerns
 * - Maintains 100% API compatibility
 * - Preserves Map-based multi-CV architecture
 */

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { subscribeWithSelector } from "zustand/middleware";

// Import constants from original types
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";
import type { IStyleVariables } from "@/types/style.types";

// Import types
import type { CVEditorStoreState } from "./types";

// Import slice creators
import { createManagementSlice } from "./slices/managementSlice";
import { createHistorySlice } from "./slices/historySlice";
import { createCVStateSlice } from "./slices/cvStateSlice";
import { createUISlice } from "./slices/uiSlice";
import { createPersistenceSlice } from "./slices/persistenceSlice";
import { createSelectorSlice } from "./slices/selectorSlice";
import { useMemo } from "react";

// Stable empty objects to prevent infinite re-renders
const EMPTY_STYLE_VARIABLES: IStyleVariables = {} as IStyleVariables;
const EMPTY_OVERRIDES = {};

// Re-export types for backward compatibility
export type { CVId, CVState } from "./types";

/**
 * Main CV Editor Store
 * Composes all slices while maintaining the same API surface
 */
export const useCVEditorStore = create<CVEditorStoreState>()(
  persist(
    subscribeWithSelector(
      immer((set, get, api) => ({
        // ==================== COMPOSE ALL SLICES ====================
        ...createManagementSlice(set, get, api),
        ...createHistorySlice(set, get, api),
        ...createCVStateSlice(set, get, api),
        ...createUISlice(set, get, api),
        ...createPersistenceSlice(set, get, api),
        ...createSelectorSlice(set, get, api),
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

// ==================== COMPATIBILITY HOOKS ====================
// These maintain the exact same API as the original store

/**
 * Hook for accessing CV editor state with optimized selectors (works with active CV)
 * Maintains exact compatibility with the original useCVEditor hook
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
  const updateCvContent = useCVEditorStore((state) => state.updateCvContent);
  const switchTemplate = useCVEditorStore((state) => state.switchTemplate);
  const resetToDefaults = useCVEditorStore((state) => state.resetToDefaults);
  const undo = useCVEditorStore((state) => state.undo);
  const redo = useCVEditorStore((state) => state.redo);
  const saveCV = useCVEditorStore((state) => state.saveCV);
  const clearError = useCVEditorStore((state) => state.clearError);

  // Computed values using direct selectors to avoid returning new objects each render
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
  // Get template styles and overrides separately for proper memoization
  const templateStyles = useCVEditorStore((state) => {
    if (!state.activeCvId) return EMPTY_STYLE_VARIABLES;
    const cvState = state.cvStates.get(state.activeCvId);
    return (cvState?.cv?.template?.style_variables ||
      EMPTY_STYLE_VARIABLES) as IStyleVariables;
  });

  const styleOverrides = useCVEditorStore((state) => {
    if (!state.activeCvId) return EMPTY_OVERRIDES;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.cv?.style_overrides || EMPTY_OVERRIDES;
  });

  // Compute effective styles with proper memoization
  const effectiveStyles = useMemo(
    () => {
      // Use the store's method to get properly merged styles
      const store = useCVEditorStore.getState();
      return store.getEffectiveStyles();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [templateStyles, styleOverrides, styleRevision]
  );

  const sectionVisibility = useCVEditorStore((state) => {
    if (!state.activeCvId) return DEFAULT_SECTION_VISIBILITY;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState?.cv?.section_visibility || DEFAULT_SECTION_VISIBILITY;
  });
  const hasUnsavedChanges = useCVEditorStore((state) => {
    if (!state.activeCvId) return false;
    const cvState = state.cvStates.get(state.activeCvId);
    return cvState ? cvState.isDirty : false;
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
    updateCvContent,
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

// Re-export the main store for direct access patterns
export default useCVEditorStore;
