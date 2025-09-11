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

  // Improved SWR + Store sync: Fetch CV data with better caching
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
      dedupingInterval: 5000, // Dedupe requests within 5 seconds
      errorRetryCount: 3,
      onSuccess: (data) => {
        // Sync to store immediately when SWR gets fresh data
        const cvMetadata = data as CVMetadata;
        if (cvMetadata && focusedCvId) {
          initializeCV(cvMetadata);
          setActiveCvId(focusedCvId);
        }
      },
      onError: (error) => {
        console.error('[useCvEditorData] SWR CV fetch error:', error);
      },
    }
  );

  // Fetch available templates (these rarely change, perfect for SWR caching)
  const {
    data: templatesResponse,
    error: templatesError,
    isLoading: templatesLoading,
  } = useSWR("/api/v1/templates", swrFetcher, { 
    refreshInterval: 0,
    dedupingInterval: 60000, // Templates change less frequently
  });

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

  // Ensure active CV ID is synced when focused CV changes
  React.useEffect(() => {
    if (focusedCvId && focusedCvId !== activeCvId) {
      // Only set active if we have the CV in store or are loading it
      if (cv?.id === focusedCvId || cvLoading) {
        setActiveCvId(focusedCvId);
      }
    }
  }, [focusedCvId, activeCvId, cv?.id, cvLoading, setActiveCvId]);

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

  // Determine loading state: loading if SWR is loading and store doesn't have the focused CV
  const effectiveLoading = cvLoading && (!cv || cv.id !== focusedCvId);
  
  // Determine error state with better fallback logic
  const storeError = focusedCvId && !cv && !cvLoading ? "CV not found in store" : undefined;
  const displayError = cvError?.message || templatesError?.message || storeError;

  return {
    // Data - Prioritize store data, fallback to SWR only if store is empty
    cv: cv || null, // Always prefer store data
    templates,
    categories,
    sectionVisibility,
    effectiveStyles,

    // Loading states - Smart loading based on store state
    cvLoading: effectiveLoading,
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
