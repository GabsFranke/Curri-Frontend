"use client";

import React, { useMemo, useCallback, useState } from "react";
import { Box } from "@mui/material";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate } from "./types/cv.types";
import { IStyleVariables } from "@/types/style.types";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { mergeInlineEdits, InlineEdit } from "@/utils/cvContentUtils";
import { useCVEditor } from "@/store/cvEditorStore";
import LivePreview from "@/components/features/editor/LivePreview";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvData } from "@/hooks/useCvData";
import { useApiClient } from "@/hooks/useApiClient";
import {
  CVPreviewProvider,
  useCVPreviewStore,
  useCVPreviewStoreInstance,
} from "@/store/cvPreviewStore";
import type { CVPreviewDomainActions } from "@/store/cvPreviewStore";
import {
  selectZoom,
  selectCurrentPage,
  selectTotalPages,
  selectShowPageBreaks,
  selectEnableInlineEdit,
  selectShowToolbar,
  selectIsFinalizing,
  selectIsPerformingAction,
} from "@/store/cvPreview/selectors";
import { LivePreviewProps } from "../editor/LivePreview";

// Wrapper component to connect LivePreview to the CVPreviewStore
const CVPreviewWithStore: React.FC<
  Omit<
    LivePreviewProps,
    | "zoomLevel"
    | "currentPage"
    | "showPageBreaks"
    | "inlineEditMode"
    | "showToolbar"
    | "setTotalPages"
    | "setError"
    | "totalPages"
    | "isFinalizing"
    | "isPerformingAction"
    | "setZoom"
    | "zoomIn"
    | "zoomOut"
    | "resetZoom"
    | "nextPage"
    | "prevPage"
    | "togglePageBreaks"
    | "toggleInlineEdit"
    | "finalize"
    | "download"
    | "toggleFavorite"
    | "duplicate"
    | "archive"
    | "delete"
  >
> = (props) => {
  // Subscribe to individual primitive selectors to avoid infinite re-renders
  // caused by object identity changes in useSyncExternalStore
  const zoomLevel = useCVPreviewStore(selectZoom);
  const currentPage = useCVPreviewStore(selectCurrentPage);
  const totalPages = useCVPreviewStore(selectTotalPages);
  const showPageBreaks = useCVPreviewStore(selectShowPageBreaks);
  const inlineEditMode = useCVPreviewStore(selectEnableInlineEdit);
  const showToolbar = useCVPreviewStore(selectShowToolbar);
  const isFinalizing = useCVPreviewStore(selectIsFinalizing);
  const isPerformingAction = useCVPreviewStore(selectIsPerformingAction);
  const storeInstance = useCVPreviewStoreInstance();

  const {
    setTotalPages,
    setError,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    nextPage,
    prevPage,
    togglePageBreaks,
    toggleInlineEdit,
    finalize,
    download,
    toggleFavorite,
    duplicate,
    archive,
    delete: deleteCv,
  } = storeInstance.getState();

  return (
    <LivePreview
      {...props}
      zoomLevel={zoomLevel}
      currentPage={currentPage}
      totalPages={totalPages}
      showPageBreaks={showPageBreaks}
      inlineEditMode={inlineEditMode}
      showToolbar={showToolbar}
      isFinalizing={isFinalizing}
      isPerformingAction={isPerformingAction}
      setTotalPages={setTotalPages}
      setError={setError}
      setZoom={setZoom}
      zoomIn={zoomIn}
      zoomOut={zoomOut}
      resetZoom={resetZoom}
      nextPage={nextPage}
      prevPage={prevPage}
      togglePageBreaks={togglePageBreaks}
      toggleInlineEdit={toggleInlineEdit}
      finalize={finalize}
      download={download}
      toggleFavorite={toggleFavorite}
      duplicate={duplicate}
      archive={archive}
      delete={deleteCv}
    />
  );
};

export interface CVPreviewProps {
  cvData: CvWithTemplate | null;
  isLoading: boolean;
  error: Error | null;
  onRetry?: () => void;
}

const CVPreview: React.FC<CVPreviewProps> = React.memo(
  ({ cvData, isLoading, error, onRetry }) => {
    // State to track inline edits that haven't been saved yet
    const [pendingInlineEdits, setPendingInlineEdits] = useState<
      Record<string, InlineEdit>
    >({});

    // Get style revision and section visibility from the editor store for reactivity tracking
    const {
      styleRevision,
      effectiveStyles: storeStyles,
      sectionVisibility,
    } = useCVEditor();
    const { showSnackbar } = useSnackbar();
    const {
      updateCvData,
      mutate,
      finalizeCv,
      downloadCv,
      toggleFavorite,
      duplicateCv,
      archiveCv,
      deleteCv,
    } = useCvData(cvData?.id || null);
    const { saveCV } = useCVEditor();
    const { updateCvContent } = useApiClient();

    // Extract and merge template styles with CV style overrides
    const cvStyles = useMemo((): IStyleVariables => {
      // If we have store styles from an active editor, use those with revision tracking
      if (storeStyles && Object.keys(storeStyles).length > 0) {
        // Get base template styles
        let templateStyles: Partial<IStyleVariables> = {};
        if (cvData?.template?.style_variables) {
          try {
            // Try to parse as JSON if it's a string
            if (typeof cvData.template.style_variables === "string") {
              templateStyles = JSON.parse(cvData.template.style_variables);
            } else {
              // If it's already an object, use it
              templateStyles = cvData.template
                .style_variables as unknown as Partial<IStyleVariables>;
            }
          } catch {
            // If parsing fails, use empty object (will fall back to defaults)
            templateStyles = {};
          }
        }

        // Use the utility function for consistent style merging with store overrides
        return getEffectiveStyles(templateStyles, storeStyles);
      }

      // Fallback to CV data styles when no active editor
      // Get base template styles
      let templateStyles: Partial<IStyleVariables> = {};
      if (cvData?.template?.style_variables) {
        try {
          // Try to parse as JSON if it's a string
          if (typeof cvData.template.style_variables === "string") {
            templateStyles = JSON.parse(cvData.template.style_variables);
          } else {
            // If it's already an object, use it
            templateStyles = cvData.template
              .style_variables as unknown as Partial<IStyleVariables>;
          }
        } catch {
          // If parsing fails, use empty object (will fall back to defaults)
          templateStyles = {};
        }
      }

      // Get CV style overrides (may not exist in older CV types)
      const overrides = ((
        cvData as CvWithTemplate & {
          style_overrides?: Partial<IStyleVariables>;
        }
      )?.style_overrides || {}) as Partial<IStyleVariables>;

      // Use the utility function for consistent style merging
      return getEffectiveStyles(templateStyles, overrides);
    }, [cvData, storeStyles]);

    // Create a reactive content object that includes the latest section visibility and pending edits
    const content = useMemo(() => {
      if (!cvData) {
        return null;
      }

      // Apply pending inline edits to the current preview content using utility function
      const mergedPreviewContent = mergeInlineEdits(
        cvData.preview_content || {},
        pendingInlineEdits
      );

      return {
        ...cvData,
        section_visibility: sectionVisibility,
        preview_content: mergedPreviewContent,
      };
    }, [cvData, sectionVisibility, pendingInlineEdits]);

    // Handle content changes from inline editing (store temporarily, don't auto-save)
    const handleContentChange = useCallback(
      (changes: Record<string, unknown>) => {
        // Extract field information from inline editing payload
        const { field, section, value } = changes;

        if (!field || typeof field !== "string" || value === undefined) {
          return;
        }

        // Create a unique key for this specific field change
        const editKey = section ? `${section}.${field}` : field;

        setPendingInlineEdits((prevEdits) => ({
          ...prevEdits,
          [editKey]: {
            field: field as string,
            section: section as string | undefined,
            value,
          },
        }));
      },
      []
    );

    // Create domain actions for store injection
    const domainActions: CVPreviewDomainActions = useMemo(
      () => ({
        onFinalize: finalizeCv,
        onDownload: downloadCv,
        onDuplicate: duplicateCv,
        onArchive: archiveCv,
        onDelete: deleteCv,
        onToggleFavorite: toggleFavorite,
        onSave: async () => {
          try {
            // If there are pending inline edits, include them in the save
            if (Object.keys(pendingInlineEdits).length > 0) {
              // Apply pending inline edits to the current preview content using utility function
              const updatedPreviewContent = mergeInlineEdits(
                cvData?.preview_content || {},
                pendingInlineEdits
              );

              // Use the new updateCvContent endpoint to save inline edits
              await updateCvContent(cvData!.id, updatedPreviewContent);

              // Revalidate the SWR cache to fetch the latest data from the server.
              // This ensures the local cache is consistent with the database.
              await mutate();

              // Clear the pending edits after successful save
              setPendingInlineEdits({});

              showSnackbar("CV saved successfully", "success");
            } else {
              // No inline edits, use the standard save flow
              await saveCV(showSnackbar, (cv) =>
                updateCvData(cv as unknown as CvWithTemplate)
              );
            }
          } catch (error) {
            console.error("Failed to save CV with inline edits:", error);
            showSnackbar("Failed to save CV", "error");
            throw error;
          }
        },
      }),
      [
        finalizeCv,
        downloadCv,
        duplicateCv,
        archiveCv,
        deleteCv,
        toggleFavorite,
        pendingInlineEdits,
        cvData,
        updateCvContent,
        mutate,
        showSnackbar,
        saveCV,
        updateCvData,
      ]
    );

    const storeConfig = useMemo(
      () => ({
        domainActions,
        storeId: cvData?.id ? `cv-preview-${cvData.id}` : "cv-preview-default",
        initialShowToolbar: true,
        initialShowPageBreaks: false,
        initialEnableInlineEdit: false,
      }),
      [domainActions, cvData?.id]
    );

    return (
      <CvSwrWrapper
        isLoading={isLoading}
        error={error}
        cvData={cvData}
        onRetry={onRetry || (() => {})}
      >
        <CVPreviewProvider config={storeConfig}>
          <Box
            sx={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              backgroundColor: "background.alternate",
            }}
          >
            <Box sx={{ flex: 1 }}>
              <CVPreviewWithStore
                content={content}
                styles={cvStyles}
                styleRevision={styleRevision}
                isTemplate={false}
                onContentChange={handleContentChange}
                isLoading={isLoading}
                error={error}
                cvData={cvData ?? undefined}
              />
            </Box>
          </Box>
        </CVPreviewProvider>
      </CvSwrWrapper>
    );
  }
);

CVPreview.displayName = "CVPreview";

export default CVPreview;
