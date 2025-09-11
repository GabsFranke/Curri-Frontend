"use client";

import React, { useMemo, useCallback } from "react";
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
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import CVPreviewToolbar from "./CVPreviewToolbar";

export interface CVPreviewProps {
  cvData: CvWithTemplate | null;
  isLoading: boolean;
  error: Error | null;
  onRetry?: () => void;
}

const CVPreview: React.FC<CVPreviewProps> = React.memo(
  ({ cvData, isLoading, error, onRetry }) => {
    // Get style revision, section visibility, and content updater from the editor store
    const {
      activeCvId,
      cv,
      styleRevision,
      effectiveStyles: storeStyles,
      sectionVisibility,
      isDirty,
      updateCvContent,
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

    // Extract and merge template styles with CV style overrides
    const isCvActiveInStore = activeCvId && activeCvId === cvData?.id;

    const cvStyles = useMemo((): IStyleVariables => {
      if (isCvActiveInStore) {
        return storeStyles;
      }
      let templateStyles: Partial<IStyleVariables> = {};
      if (cvData?.template?.style_variables) {
        try {
          if (typeof cvData.template.style_variables === "string") {
            templateStyles = JSON.parse(cvData.template.style_variables);
          } else {
            templateStyles = cvData.template
              .style_variables as unknown as Partial<IStyleVariables>;
          }
        } catch {
          templateStyles = {};
        }
      }
      const overrides = ((
        cvData as CvWithTemplate & {
          style_overrides?: Partial<IStyleVariables>;
        }
      )?.style_overrides || {}) as Partial<IStyleVariables>;
      return getEffectiveStyles(templateStyles, overrides);
    }, [cvData, storeStyles, isCvActiveInStore]);

    // Create a reactive content object that includes the latest section visibility
    const content = useMemo(() => {
      const baseContent = isCvActiveInStore ? cv : cvData;
      if (!baseContent) {
        return null;
      }

      const finalCvData = {
        ...cvData,
        ...baseContent,
        section_visibility: isCvActiveInStore
          ? sectionVisibility
          : baseContent.section_visibility,
        preview_content: baseContent.preview_content || {},
      };

      return finalCvData as CvWithTemplate;
    }, [cvData, isCvActiveInStore, cv, sectionVisibility]);

    // Handle content changes from inline editing - process and update store
    const handleContentChange = useCallback(
      (changes: Record<string, unknown>) => {
        // Only proceed if CV is active in the store
        if (!isCvActiveInStore || !cv) {
          return;
        }

        // Extract field information from inline editing payload
        const { field, section, value } = changes;

        if (!field || typeof field !== "string" || value === undefined) {
          return;
        }

        // Create inline edit structure
        const editKey = section ? `${section}.${field}` : field;
        const inlineEdit: InlineEdit = {
          field: field as string,
          section: section as string | undefined,
          value,
        };

        // Convert the inline edit to the proper content format
        const currentContent = cv.preview_content || {};
        const updatedContent = mergeInlineEdits(currentContent, {
          [editKey]: inlineEdit,
        });

        // Update the store with the merged content
        updateCvContent(updatedContent);
      },
      [isCvActiveInStore, cv, updateCvContent]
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
            if (!isDirty) {
              showSnackbar("No changes to save", "info");
              return;
            }

            // Save CV data from the store (all changes are now managed in the store)
            await saveCV(showSnackbar, async (savedCv) => {
              // After the main CV data is saved, update the SWR cache
              await updateCvData(savedCv as unknown as CvWithTemplate);
            });

            // Revalidate SWR cache
            await mutate();
            showSnackbar("CV saved successfully", "success");
          } catch (error) {
            console.error("Failed to save CV:", error);
            showSnackbar("Failed to save CV", "error");
            throw error; // Re-throw to notify caller if needed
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
        isDirty,
        saveCV,
        updateCvData,
        mutate,
        showSnackbar,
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
            <CVPreviewToolbar cvData={cvData ?? undefined} />
            <Box sx={{ flex: 1, overflow: "hidden" }}>
              <LivePreview
                content={content}
                styles={cvStyles}
                styleRevision={styleRevision}
                previewType="cv"
                onContentChange={handleContentChange}
                isLoading={isLoading}
                error={error}
                cvData={cvData ?? undefined}
                onSave={domainActions.onSave}
                isDirty={isDirty}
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
