/**
 * Type definitions for the refactored CV Editor store
 * Extracted from the monolithic implementation to be shared across slices
 */

import type {
  CVMetadata,
  IStyleVariables,
  CVSectionVisibility,
  Template,
} from "@/types/style.types";

// ==================== BASIC TYPES ====================

export type CVId = string;

// ==================== HISTORY TYPES ====================

export interface CVEditorHistoryEntry {
  styleOverrides: Partial<IStyleVariables>;
  sectionVisibility: CVSectionVisibility;
  timestamp: Date;
}

export interface CVHistory {
  past: CVEditorHistoryEntry[];
  present: CVEditorHistoryEntry | null;
  future: CVEditorHistoryEntry[];
  maxSize: number;
}

// ==================== PER-CV STATE ====================

/**
 * Complete state for a single CV in the editor
 * This mirrors the original CVEditorCVState exactly
 */
export interface CVState {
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
  history: CVHistory;

  // Performance optimization flags
  batchingUpdates: boolean;
}

// ==================== ROOT STORE STATE ====================

/**
 * Root state shape for the CV editor store
 * Contains the Map of CVs plus global state
 */
export interface CVEditorRootState {
  // Multi-CV state management
  cvStates: Map<CVId, CVState>;
  activeCvId: CVId | null;

  // Global UI state
  expandedSections: string[];
  showResetDialog: boolean;
  showTemplateDialog: boolean;
  selectedTemplate: string | null;
}

// ==================== SLICE INTERFACES ====================

/**
 * Management slice - handles CV lifecycle and active ID
 */
export interface ManagementSlice {
  // State
  cvStates: Map<CVId, CVState>;
  activeCvId: CVId | null;

  // Actions
  setActiveCvId: (cvId: CVId | null) => void;
  initializeCV: (cv: CVMetadata) => void;
  cleanupCV: (cvId: CVId) => void;
}

/**
 * History slice - handles undo/redo and batching
 */
export interface HistorySlice {
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
  batchUpdate: (updates: () => void) => void;
}

/**
 * CV State slice - handles core CV data operations
 */
export interface CVStateSlice {
  updateStyleOverrides: (overrides: Partial<IStyleVariables>) => void;
  updateSectionVisibility: (visibility: CVSectionVisibility) => void;
  updateCvContent: (contentUpdates: Record<string, unknown>) => void;
  switchTemplate: (template: Template) => void;
  resetToDefaults: () => void;
}

/**
 * UI slice - handles dialogs and global UI state
 */
export interface UISlice {
  // State
  expandedSections: string[];
  showResetDialog: boolean;
  showTemplateDialog: boolean;
  selectedTemplate: string | null;

  // Actions
  toggleSection: (sectionId: string) => void;
  setShowResetDialog: (show: boolean) => void;
  setShowTemplateDialog: (show: boolean) => void;
  setSelectedTemplate: (templateId: string | null) => void;
}

/**
 * Persistence slice - handles save/load operations
 */
export interface PersistenceSlice {
  saveCV: (
    showSnackbar: (message: string, severity: "success" | "error") => void,
    onSave?: (cv: CVMetadata) => Promise<void>
  ) => Promise<void>;
  setError: (error: string | null) => void;
  clearError: () => void;
}

/**
 * Selector slice - computed values and queries
 */
export interface SelectorSlice {
  getActiveCVState: () => CVState | null;
  getEffectiveStyles: () => IStyleVariables;
  getCurrentSectionVisibility: () => CVSectionVisibility;
  canUndo: () => boolean;
  canRedo: () => boolean;
  hasUnsavedChanges: () => boolean;
  getCVState: (cvId: CVId) => CVState | null;
  hasUnsavedChangesForCV: (cvId: CVId) => boolean;
  getAllCVsWithUnsavedChanges: () => CVId[];
}

// ==================== COMPLETE STORE TYPE ====================

/**
 * Complete CV Editor store type combining all slices
 */
export interface CVEditorStoreState
  extends CVEditorRootState,
    ManagementSlice,
    HistorySlice,
    CVStateSlice,
    UISlice,
    PersistenceSlice,
    SelectorSlice {}

// ==================== UTILITY TYPES ====================

/**
 * Context object passed to withActiveCV callbacks
 */
export interface ActiveCVContext {
  id: CVId;
  cvState: CVState;
  setCvState: (updater: (draft: CVState) => void) => void;
  pushHistory: (label?: string) => void;
  markDirty: () => void;
  bumpStyleRevision: () => void;
}

/**
 * Options for withActiveCV helper
 */
export interface WithActiveCVOptions<T = void> {
  defaultValue?: T;
  warn?: boolean; // default true, logs console.warn
  captureHistory?: boolean | string; // label string or true
}

/**
 * Zustand store creator function type for slices
 * Uses any for set to be compatible with both Immer and non-Immer usage
 */
export type SliceCreator<TSlice> = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  set: any,
  get: () => CVEditorStoreState,
  api: {
    subscribe: (
      listener: (
        state: CVEditorStoreState,
        prevState: CVEditorStoreState
      ) => void
    ) => () => void;
  }
) => TSlice;
