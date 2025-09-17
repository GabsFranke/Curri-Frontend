/**
 * Template Editor Data Hook - Integrates SWR with Template Editor Store
 *
 * This hook provides a unified interface for template editing by combining:
 * - SWR template data fetching (useTemplateData)
 * - Template editor state management (templateEditorStore)
 *
 * It follows the same pattern as useCvEditorData for consistency.
 */

"use client";

import React from "react";
import { useTemplateData } from "./useTemplateData";
import { useTemplateEditor } from "@/store/templateEditorStore";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import type { Template, StyleVariables } from "@/types/style.types";

/**
 * Return type for useTemplateEditorData hook
 */
interface UseTemplateEditorDataReturn {
  // Data
  template: Template | null;

  // Loading states
  templateLoading: boolean;
  saving: boolean;

  // Error states
  templateError: Error | null;
  error: string | null;

  // Save state
  isDirty: boolean;
  lastSaved: Date | null;

  // Style change tracking
  styleRevision: number;

  // History state
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  updateTemplateStyles: (styles: Partial<StyleVariables>) => void;
  updateTemplateMeta: (
    meta: Partial<Omit<Template, "style_variables">>
  ) => void;
  save: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  resetTemplate: () => void;
  clearError: () => void;
}

/**
 * Custom hook that encapsulates all template editor data fetching and mutation logic.
 * This abstracts the data layer from components, providing a clean interface
 * for template editor operations while maintaining separation of concerns.
 *
 * @param templateId - The ID of the template to edit, or null to disable
 * @returns Comprehensive template editor interface
 */
export const useTemplateEditorData = (
  templateId: string | null
): UseTemplateEditorDataReturn => {
  const apiClient = useApiClient();
  const { showSnackbar } = useSnackbar();

  // Fetch template data using SWR
  const {
    template: serverTemplate,
    isLoading: templateLoading,
    error: templateError,
    mutate: mutateTemplate,
  } = useTemplateData(templateId);

  // Use template editor store hooks
  const {
    activeTemplateId,
    activeTemplate,
    isDirty,
    isSaving,
    lastSaved,
    error: storeError,
    styleRevision,
    canUndo,
    canRedo,
    setActiveTemplate,
    updateTemplateStyles,
    updateTemplateMeta,
    saveTemplate,
    undo,
    redo,
    resetTemplate,
    clearError,
  } = useTemplateEditor();

  // Sync server data with store when template data loads
  React.useEffect(() => {
    if (serverTemplate && templateId) {
      // CRITICAL FIX: Only sync if the server template ID matches the current templateId
      // This prevents race conditions where old server data overwrites new template selections
      if (serverTemplate.id === templateId && activeTemplateId === templateId) {
        // Always sync server data to get latest changes from agent tools
        // But preserve any unsaved local changes by checking if dirty
        if (!activeTemplate || activeTemplate.id !== templateId || !isDirty) {
          setActiveTemplate(serverTemplate);
        }
      }
    }
  }, [
    serverTemplate,
    templateId,
    activeTemplateId,
    activeTemplate,
    isDirty,
    setActiveTemplate,
  ]);

  // Create save handler that uses the API client and shows notifications
  const save = React.useCallback(async () => {
    if (!templateId) return;

    try {
      await saveTemplate(apiClient, showSnackbar);
      // Revalidate SWR cache to get fresh server data
      await mutateTemplate();
    } catch (error) {
      // Error handling is done in the store's saveTemplate action
      console.error("Save failed:", error);
    }
  }, [templateId, saveTemplate, apiClient, showSnackbar, mutateTemplate]);

  // Determine the current template to use (store version takes precedence for editing)
  const currentTemplate = activeTemplate || serverTemplate;

  // Determine error states
  const displayError = storeError || templateError?.message;

  return {
    // Data
    template: currentTemplate,

    // Loading states
    templateLoading,
    saving: isSaving,

    // Error states
    templateError,
    error: displayError || null,

    // Save state
    isDirty,
    lastSaved,

    // Style change tracking
    styleRevision,

    // History state
    canUndo,
    canRedo,

    // Actions
    updateTemplateStyles,
    updateTemplateMeta,
    save,
    undo,
    redo,
    resetTemplate,
    clearError,
  };
};

export default useTemplateEditorData;
