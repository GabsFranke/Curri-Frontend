"use client";

import React from "react";
import useSWR, { mutate } from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvViewStore } from "@/store/cvViewStore";
import { useCVEditor, useCVEditorSaveState } from "@/store/cvEditorStore";
import {
  CVMetadata,
  Template,
  TemplateCategory,
  CVSectionVisibility,
  IStyleVariables,
} from "@/types/style.types";

interface UseCvEditorDataReturn {
  // Data
  cv: CVMetadata | null;
  templates: Template[];
  categories: TemplateCategory[];
  sectionVisibility: CVSectionVisibility;
  effectiveStyles: IStyleVariables;

  // Loading states
  cvLoading: boolean;
  templatesLoading: boolean;
  saving: boolean;

  // Error states
  cvError: Error | undefined;
  templatesError: Error | undefined;
  error: string | null;

  // Save state
  isDirty: boolean;
  lastSaved: Date | null;

  // History State
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  save: () => Promise<void>;
  handleCVChange: (updatedCV: Partial<CVMetadata>) => void;
  undo: () => void;
  redo: () => void;
  resetToDefaults: () => void;
  switchTemplate: (template: Template) => void;
}

/**
 * Custom hook that encapsulates all CV editor data fetching and mutation logic.
 * This abstracts the data layer from components, providing a clean interface
 * for CV editor operations while maintaining separation of concerns.
 */
export const useCvEditorData = (): UseCvEditorDataReturn => {
  const apiClient = useApiClient();
  const { focusedCvId } = useCvViewStore();
  const { showSnackbar } = useSnackbar();

  // Use Zustand store hooks for CV editor state
  const {
    activeCvId,
    cv,
    isDirty,
    setActiveCvId,
    initializeCV,
    updateStyleOverrides,
    updateSectionVisibility,
    switchTemplate,
    saveCV,
    sectionVisibility,
    effectiveStyles,
    canUndo,
    canRedo,
    undo,
    redo,
    resetToDefaults,
  } = useCVEditor();

  const { isSaving, lastSaved } = useCVEditorSaveState();

  // Ensure the editor store is synced with the focused CV
  React.useEffect(() => {
    if (focusedCvId !== activeCvId) {
      setActiveCvId(focusedCvId);
    }
  }, [focusedCvId, activeCvId, setActiveCvId]);

  // Fetch CV data
  const {
    data: cvData,
    error: cvError,
    isLoading: cvLoading,
  } = useSWR(
    focusedCvId ? `/api/v1/cvs/${focusedCvId}/view` : null,
    swrFetcher,
    {
      refreshInterval: 0,
      revalidateOnFocus: false,
    }
  );

  // Fetch available templates
  const {
    data: templatesResponse,
    error: templatesError,
    isLoading: templatesLoading,
  } = useSWR("/api/v1/templates", swrFetcher, { refreshInterval: 0 });

  // Parse server response data
  const serverCV = cvData as CVMetadata | undefined;
  const templates = React.useMemo(() => {
    const response = templatesResponse as
      | {
          data?: {
            data?: Template[];
            categories?: TemplateCategory[];
          };
        }
      | undefined;
    return response?.data?.data || [];
  }, [templatesResponse]);

  const categories = React.useMemo(() => {
    const response = templatesResponse as
      | {
          data?: {
            data?: Template[];
            categories?: TemplateCategory[];
          };
        }
      | undefined;
    return response?.data?.categories || [];
  }, [templatesResponse]);

  // Initialize CV in Zustand store when server data is loaded
  React.useEffect(() => {
    if (serverCV && focusedCvId) {
      // Always initialize when we have server data, as the store will handle
      // whether to create new state or update existing state
      initializeCV(serverCV);
    }
  }, [serverCV, focusedCvId, initializeCV]);

  // Save handler that integrates with the Zustand store
  const save = React.useCallback(async () => {
    if (!cv?.id || !focusedCvId) return;

    const saveHandler = async (cvToSave: CVMetadata) => {
      // Ensure style_overrides is a clean JSON object before sending
      const cleanStyleOverrides = cvToSave.style_overrides
        ? JSON.parse(JSON.stringify(cvToSave.style_overrides))
        : {};

      await apiClient.updateCvCustomization(cvToSave.id, {
        style_overrides: cleanStyleOverrides,
        section_visibility: cvToSave.section_visibility as Record<
          string,
          boolean
        >,
        template_id: cvToSave.template_id,
      });

      // Revalidate CV data to get updated server state
      await mutate(`/api/v1/cvs/${cvToSave.id}/view`);
    };

    // The saveCV action in the store now handles snackbar notifications
    // for both success and error cases. We just need to await it.
    await saveCV(showSnackbar, saveHandler);
  }, [cv?.id, focusedCvId, saveCV, apiClient, showSnackbar]);

  // Handler for generic CV changes
  const handleCVChange = React.useCallback(
    (updatedCV: Partial<CVMetadata>) => {
      if (updatedCV.style_overrides) {
        updateStyleOverrides(updatedCV.style_overrides);
      }
      if (updatedCV.section_visibility) {
        updateSectionVisibility(updatedCV.section_visibility);
      }
      if (updatedCV.template_id && updatedCV.template_id !== cv?.template_id) {
        const newTemplate = templates.find(
          (t) => t.id === updatedCV.template_id
        );
        if (newTemplate) {
          switchTemplate(newTemplate);
        }
      }
    },
    [
      updateStyleOverrides,
      updateSectionVisibility,
      switchTemplate,
      cv?.template_id,
    ]
  );

  // Determine error states
  const storeError = focusedCvId && !cv ? "CV data is loading..." : undefined;
  const displayError =
    cvError?.message || templatesError?.message || storeError;

  return {
    // Data
    cv: cv || serverCV || null,
    templates,
    categories,
    sectionVisibility,
    effectiveStyles,

    // Loading states
    cvLoading,
    templatesLoading,
    saving: isSaving,

    // Error states
    cvError,
    templatesError,
    error: displayError || null,

    // Save state
    isDirty,
    lastSaved,

    // History State
    canUndo,
    canRedo,

    // Actions
    save,
    handleCVChange,
    undo,
    redo,
    resetToDefaults,
    switchTemplate,
  };
};
