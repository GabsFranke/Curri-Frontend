/**
 * Template Editor Store - Manages template editing state with history and save functionality
 *
 * This store is designed to be simpler than the CV editor store since it handles
 * only one template at a time. It follows similar patterns but is streamlined
 * for template-specific operations.
 */

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import cloneDeep from "lodash/cloneDeep";
import merge from "lodash/merge";
import isEqual from "lodash/isEqual";
import pick from "lodash/pick";
import keys from "lodash/keys";
import { mutate } from "swr";
import { AxiosResponse } from "axios";

import type { Template, StyleVariables } from "@/types/style.types";

// ==================== TYPES ====================

type ApiClient = {
  updateTemplate: (
    id: string,
    data: Partial<Template>
  ) => Promise<AxiosResponse<Template>>;
};

/**
 * History entry for undo/redo functionality
 * Only stores the fields that were changed to keep memory usage minimal
 */
interface TemplateHistoryEntry {
  type: "styles" | "meta";
  previousValues: Record<string, unknown>;
  changedKeys: string[];
  timestamp: Date;
}

interface TemplateHistory {
  past: TemplateHistoryEntry[];
  future: TemplateHistoryEntry[];
  maxSize: number;
}

interface TemplateEditorState {
  // Core state
  activeTemplateId: string | null;
  activeTemplate: Template | null;
  originalTemplate: Template | null; // For dirty checking

  // Status
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
  error: string | null;

  // Style change tracking for reactivity
  styleRevision: number;

  // History for undo/redo
  history: TemplateHistory;

  // Actions
  setActiveTemplateId: (id: string | null) => void;
  setActiveTemplate: (template: Template) => void;
  updateTemplateStyles: (styles: Partial<StyleVariables>) => void;
  updateTemplateMeta: (
    meta: Partial<Omit<Template, "style_variables">>
  ) => void;
  undo: () => void;
  redo: () => void;
  saveTemplate: (
    apiClient: ApiClient,
    showSnackbar?: (message: string, severity: "success" | "error") => void
  ) => Promise<void>;
  clearError: () => void;
  resetTemplate: () => void;
  bumpStyleRevision: () => void;

  // Computed getters
  canUndo: () => boolean;
  canRedo: () => boolean;
}

// ==================== CONSTANTS ====================

const INITIAL_HISTORY: TemplateHistory = {
  past: [],
  future: [],
  maxSize: 50,
};

// Fields that can be changed in template metadata (excluding immutable server fields)
const MUTABLE_TEMPLATE_FIELDS = [
  "name",
  "description",
  "styleIds",
  "is_public",
  "html_template",
  "base_css",
  "preview_image_url",
];

// ==================== HELPER FUNCTIONS ====================

/**
 * Safely compute dirty state by comparing current template with original
 */
function computeIsDirty(
  activeTemplate: Template | null,
  originalTemplate: Template | null
): boolean {
  if (!activeTemplate || !originalTemplate) return false;
  return !isEqual(activeTemplate, originalTemplate);
}

/**
 * Add entry to history while respecting max size
 */
function addToHistory(
  history: TemplateHistory,
  entry: TemplateHistoryEntry
): TemplateHistory {
  const newPast = [...history.past, entry];

  // Trim history if it exceeds max size
  if (newPast.length > history.maxSize) {
    newPast.shift(); // Remove oldest entry
  }

  return {
    past: newPast,
    future: [], // Clear future on new action
    maxSize: history.maxSize,
  };
}

/**
 * Create a minimal save payload with only changed fields
 */
function createSavePayload(
  activeTemplate: Template,
  originalTemplate: Template
): Partial<Template> {
  const payload: Partial<Template> = {};

  // Check each mutable field for changes
  for (const field of MUTABLE_TEMPLATE_FIELDS) {
    const key = field as keyof Template;
    if (!isEqual(activeTemplate[key], originalTemplate[key])) {
      (payload as Record<keyof Template, unknown>)[key] = activeTemplate[key];
    }
  }

  // Always include full style_variables if any styles changed to avoid deep diff complexity
  if (
    !isEqual(activeTemplate.style_variables, originalTemplate.style_variables)
  ) {
    payload.style_variables = activeTemplate.style_variables;
  }

  return payload;
}

// ==================== STORE IMPLEMENTATION ====================

export const useTemplateEditorStore = create<TemplateEditorState>()(
  persist(
    immer((set, get) => ({
      // ==================== INITIAL STATE ====================
      activeTemplateId: null,
      activeTemplate: null,
      originalTemplate: null,
      isDirty: false,
      isSaving: false,
      lastSaved: null,
      error: null,
      styleRevision: 0,
      history: INITIAL_HISTORY,

      // ==================== ACTIONS ====================

      setActiveTemplateId: (id) =>
        set((state) => {
          state.activeTemplateId = id;
          // Clear template data if ID is changing to prevent stale data flashing
          if (state.activeTemplate && state.activeTemplate.id !== id) {
            state.activeTemplate = null;
            state.originalTemplate = null;
            state.isDirty = false;
            state.error = null;
            state.styleRevision = 0;
            state.history = INITIAL_HISTORY;
          }
        }),

      setActiveTemplate: (template) =>
        set((state) => {
          state.activeTemplateId = template.id;
          state.activeTemplate = template;
          state.originalTemplate = cloneDeep(template);
          state.isDirty = false;
          state.error = null;
          state.styleRevision = 0;
          state.history = INITIAL_HISTORY; // Reset history when switching templates
        }),

      updateTemplateStyles: (stylesPartial) =>
        set((state) => {
          if (!state.activeTemplate) {
            return;
          }

          // Create history entry with previous style_variables
          const historyEntry: TemplateHistoryEntry = {
            type: "styles",
            previousValues: {
              style_variables: cloneDeep(state.activeTemplate.style_variables),
            },
            changedKeys: ["style_variables"],
            timestamp: new Date(),
          };

          // Update styles using deep merge
          state.activeTemplate.style_variables = merge(
            cloneDeep(state.activeTemplate.style_variables),
            stylesPartial
          );

          // Update history, dirty state, and bump style revision
          state.history = addToHistory(state.history, historyEntry);
          state.isDirty = computeIsDirty(
            state.activeTemplate,
            state.originalTemplate
          );
          state.styleRevision = (state.styleRevision || 0) + 1;
          state.error = null;
        }),

      updateTemplateMeta: (metaPartial) =>
        set((state) => {
          if (!state.activeTemplate) {
            return;
          }

          // Get only the keys being changed
          const changedKeys = keys(metaPartial);

          // Create history entry with previous values for changed keys only
          const historyEntry: TemplateHistoryEntry = {
            type: "meta",
            previousValues: pick(state.activeTemplate, changedKeys),
            changedKeys,
            timestamp: new Date(),
          };

          // Update template metadata
          Object.assign(state.activeTemplate, metaPartial);

          // Update history and dirty state (no style revision bump for meta changes)
          state.history = addToHistory(state.history, historyEntry);
          state.isDirty = computeIsDirty(
            state.activeTemplate,
            state.originalTemplate
          );
          state.error = null;
        }),

      undo: () =>
        set((state) => {
          if (!state.activeTemplate || state.history.past.length === 0) return;

          const lastEntry = state.history.past[state.history.past.length - 1];

          // Create future entry with current values for the same keys
          const currentValues =
            lastEntry.type === "styles"
              ? {
                  style_variables: cloneDeep(
                    state.activeTemplate.style_variables
                  ),
                }
              : pick(state.activeTemplate, lastEntry.changedKeys);

          const futureEntry: TemplateHistoryEntry = {
            type: lastEntry.type,
            previousValues: currentValues,
            changedKeys: lastEntry.changedKeys,
            timestamp: new Date(),
          };

          // Restore previous values
          if (lastEntry.type === "styles") {
            state.activeTemplate.style_variables = lastEntry.previousValues
              .style_variables as StyleVariables;
          } else {
            Object.assign(state.activeTemplate, lastEntry.previousValues);
          }

          // Update history
          state.history.past.pop();
          state.history.future.push(futureEntry);

          // Update dirty state
          state.isDirty = computeIsDirty(
            state.activeTemplate,
            state.originalTemplate
          );
        }),

      redo: () =>
        set((state) => {
          if (!state.activeTemplate || state.history.future.length === 0)
            return;

          const nextEntry =
            state.history.future[state.history.future.length - 1];

          // Create past entry with current values
          const currentValues =
            nextEntry.type === "styles"
              ? {
                  style_variables: cloneDeep(
                    state.activeTemplate.style_variables
                  ),
                }
              : pick(state.activeTemplate, nextEntry.changedKeys);

          const pastEntry: TemplateHistoryEntry = {
            type: nextEntry.type,
            previousValues: currentValues,
            changedKeys: nextEntry.changedKeys,
            timestamp: new Date(),
          };

          // Apply next values
          if (nextEntry.type === "styles") {
            state.activeTemplate.style_variables = nextEntry.previousValues
              .style_variables as StyleVariables;
          } else {
            Object.assign(state.activeTemplate, nextEntry.previousValues);
          }

          // Update history
          state.history.future.pop();
          state.history.past.push(pastEntry);

          // Update dirty state
          state.isDirty = computeIsDirty(
            state.activeTemplate,
            state.originalTemplate
          );
        }),

      saveTemplate: async (apiClient, showSnackbar) => {
        const state = get();

        if (!state.activeTemplate || !state.originalTemplate) {
          return;
        }

        if (!state.isDirty) {
          showSnackbar?.("No changes to save", "success");
          return;
        }

        set((draft) => {
          draft.isSaving = true;
          draft.error = null;
        });

        try {
          // Create minimal payload with only changed fields
          const savePayload = createSavePayload(
            state.activeTemplate,
            state.originalTemplate
          );

          // Call API to update template
          const response = await apiClient.updateTemplate(
            state.activeTemplate.id,
            savePayload
          );
          const updatedTemplate = response.data;

          // Update SWR cache
          await mutate(`/api/v1/templates/${state.activeTemplate.id}`);

          set((draft) => {
            draft.originalTemplate = cloneDeep(updatedTemplate);
            draft.activeTemplate = updatedTemplate;
            draft.isDirty = false;
            draft.lastSaved = new Date();
            draft.isSaving = false;
            draft.error = null;
          });

          showSnackbar?.("Template saved successfully", "success");
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Failed to save template";

          set((draft) => {
            draft.isSaving = false;
            draft.error = errorMessage;
          });

          showSnackbar?.(errorMessage, "error");
          throw error; // Re-throw for caller handling if needed
        }
      },

      clearError: () =>
        set((state) => {
          state.error = null;
        }),

      resetTemplate: () =>
        set((state) => {
          if (!state.originalTemplate) return;

          state.activeTemplate = cloneDeep(state.originalTemplate);
          state.isDirty = false;
          state.history = INITIAL_HISTORY;
          state.error = null;
        }),

      bumpStyleRevision: () =>
        set((state) => {
          state.styleRevision = (state.styleRevision || 0) + 1;
        }),

      // ==================== COMPUTED GETTERS ====================

      canUndo: () => {
        const state = get();
        return state.history.past.length > 0;
      },

      canRedo: () => {
        const state = get();
        return state.history.future.length > 0;
      },
    })),
    {
      name: "template-editor-storage",
      partialize: (state) => ({
        // Only persist the activeTemplateId, not the template data itself
        // to avoid stale data issues
        activeTemplateId: state.activeTemplateId,
      }),
    }
  )
);

// ==================== CONVENIENCE HOOKS ====================

/**
 * Hook for accessing template editor state with optimized selectors
 */
export const useTemplateEditor = () => {
  // Use individual selectors to minimize re-renders
  const activeTemplateId = useTemplateEditorStore(
    (state) => state.activeTemplateId
  );
  const activeTemplate = useTemplateEditorStore(
    (state) => state.activeTemplate
  );
  const originalTemplate = useTemplateEditorStore(
    (state) => state.originalTemplate
  );
  const isDirty = useTemplateEditorStore((state) => state.isDirty);
  const isSaving = useTemplateEditorStore((state) => state.isSaving);
  const lastSaved = useTemplateEditorStore((state) => state.lastSaved);
  const error = useTemplateEditorStore((state) => state.error);
  const styleRevision = useTemplateEditorStore((state) => state.styleRevision);

  // Actions (stable references)
  const setActiveTemplateId = useTemplateEditorStore(
    (state) => state.setActiveTemplateId
  );
  const setActiveTemplate = useTemplateEditorStore(
    (state) => state.setActiveTemplate
  );
  const updateTemplateStyles = useTemplateEditorStore(
    (state) => state.updateTemplateStyles
  );
  const updateTemplateMeta = useTemplateEditorStore(
    (state) => state.updateTemplateMeta
  );
  const undo = useTemplateEditorStore((state) => state.undo);
  const redo = useTemplateEditorStore((state) => state.redo);
  const saveTemplate = useTemplateEditorStore((state) => state.saveTemplate);
  const clearError = useTemplateEditorStore((state) => state.clearError);
  const resetTemplate = useTemplateEditorStore((state) => state.resetTemplate);
  const bumpStyleRevision = useTemplateEditorStore((state) => state.bumpStyleRevision);

  // Computed values
  const canUndo = useTemplateEditorStore((state) => state.canUndo());
  const canRedo = useTemplateEditorStore((state) => state.canRedo());

  return {
    // State
    activeTemplateId,
    activeTemplate,
    originalTemplate,
    isDirty,
    isSaving,
    lastSaved,
    error,
    styleRevision,

    // History
    canUndo,
    canRedo,

    // Actions
    setActiveTemplateId,
    setActiveTemplate,
    updateTemplateStyles,
    updateTemplateMeta,
    undo,
    redo,
    saveTemplate,
    clearError,
    resetTemplate,
    bumpStyleRevision,
  };
};

/**
 * Hook for accessing only save state (for save indicators)
 */
export const useTemplateEditorSaveState = () => {
  const isDirty = useTemplateEditorStore((state) => state.isDirty);
  const isSaving = useTemplateEditorStore((state) => state.isSaving);
  const lastSaved = useTemplateEditorStore((state) => state.lastSaved);
  const error = useTemplateEditorStore((state) => state.error);

  return {
    isDirty,
    isSaving,
    lastSaved,
    error,
  };
};

// Re-export the main store for direct access patterns
export default useTemplateEditorStore;
