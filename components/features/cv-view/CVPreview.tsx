"use client";

import React, { useMemo, useCallback, useEffect } from "react";
import { Box } from "@mui/material";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate } from "./types/cv.types";
import { StyleVariables } from "@/types/style.types";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { useEditingData } from "@/hooks/useEditingData";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import {
  selectCleanupDocument,
  selectDocument,
  selectGetDocumentState,
  selectInitializeDocument,
} from "@/store/documentEditingStore/selectors";
import { DocumentData } from "@/store/documentEditingStore/types";
import LivePreview from "@/components/features/editor/LivePreview";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvData } from "@/hooks/useCvData";
import { useCvActions } from "@/hooks/useCvActions";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import CVPreviewToolbar from "./CVPreviewToolbar";
import type {
  ExperienceItem,
  EducationItem,
  ProjectItem,
  SkillCategory,
  CertificationItem,
  AwardItem,
  PublicationItem,
  VolunteerExperienceItem,
  LanguageItem,
  CustomSectionObject,
} from "@/types/cv-content.types";

export interface CVPreviewProps {
  cvId: string;
  isFocused: boolean;
}

const CVPreview: React.FC<CVPreviewProps> = React.memo(
  ({ cvId, isFocused }) => {
    const { showSnackbar } = useSnackbar();

    // Fetch read-only data and actions using useCvData
    const {
      data: cvData,
      isLoading: isCvDataLoading,
      error: cvDataError,
      mutate: mutateCvData,
    } = useCvData(cvId, isFocused);

    const {
      finalizeCv: finalizeCvAction,
      downloadCv: downloadCvAction,
      toggleFavorite: toggleFavoriteAction,
      duplicateCv: duplicateCvAction,
      archiveCv: archiveCvAction,
      deleteCv: deleteCvAction,
    } = useCvActions();

    // Get editing state from the new document hook
    const {
      document: _cv,
      isDirty: isEditingDirty,
      error: editingError,
      updateDocument,
      saveDocument,
      styleRevision,
    } = useEditingData({
      documentId: cvId,
      documentType: "cv",
    });

    // Select state and actions using pre-built, stable selectors
    const content = useDocumentEditingStore(
      selectDocument(cvId)
    ) as CvWithTemplate | null;
    const initializeDocument = useDocumentEditingStore(
      selectInitializeDocument
    );
    const cleanupDocument = useDocumentEditingStore(selectCleanupDocument);
    const getDocumentState = useDocumentEditingStore(selectGetDocumentState);

    // Initialize the document in the editing store once it's fetched,
    // but only if it hasn't been initialized yet.
    useEffect(() => {
      const docState = getDocumentState(cvId);
      if (cvData && !docState) {
        initializeDocument(cvId, cvData as unknown as DocumentData, "cv");
      }

      // Cleanup the document from the store on unmount
      return () => {
        cleanupDocument(cvId);
      };
    }, [cvId, cvData, initializeDocument, cleanupDocument, getDocumentState]);

    // Calculate effective styles from the document in the store
    const cvStyles = useMemo((): StyleVariables => {
      const source = content || cvData;
      return getEffectiveStyles(
        source?.template?.style_variables,
        source?.style_overrides
      );
    }, [content, cvData]);

    // Handle content changes from inline editing
    const handleContentChange = useCallback(
      (changes: Record<string, unknown>) => {
        if (!content || !content.preview_content) {
          return;
        }

        const { field, section, value, index } = changes;

        if (typeof field !== "string" || value === undefined) {
          return;
        }

        // Create a proper update that preserves all existing content
        const updatedPreviewContent = { ...content.preview_content };

        if (
          section &&
          typeof section === "string" &&
          section !== "root" &&
          index !== undefined &&
          typeof index === "number"
        ) {
          // Handle array-based sections
          const sectionArray = [
            ...(content.preview_content[section] as Array<
              | ExperienceItem
              | EducationItem
              | ProjectItem
              | SkillCategory
              | CertificationItem
              | AwardItem
              | PublicationItem
              | VolunteerExperienceItem
              | LanguageItem
              | CustomSectionObject
            >),
          ];
          if (sectionArray[index]) {
            sectionArray[index] = { ...sectionArray[index], [field]: value };
            updatedPreviewContent[section] = sectionArray;
          }
        } else if (
          section &&
          typeof section === "string" &&
          section !== "root"
        ) {
          // Handle object-based sections
          updatedPreviewContent[section] = {
            ...(content.preview_content[section] as object),
            [field]: value,
          };
        } else {
          // Handle root-level fields
          updatedPreviewContent[field] = value;
        }

        const updatePayload = { preview_content: updatedPreviewContent };

        updateDocument(updatePayload);
      },
      [content, updateDocument]
    );

    // Create domain actions for store injection
    const domainActions: CVPreviewDomainActions = useMemo(
      () => ({
        onFinalize: async () => {
          if (cvId) await finalizeCvAction(cvId);
        },
        onDownload: async () => {
          if (cvId) await downloadCvAction(cvId);
        },
        onDuplicate: async () => {
          if (cvId) await duplicateCvAction(cvId);
        },
        onArchive: async () => {
          if (cvId) await archiveCvAction(cvId);
        },
        onDelete: async () => {
          if (cvId) await deleteCvAction(cvId);
        },
        onToggleFavorite: async () => {
          if (cvId)
            await toggleFavoriteAction(cvId, content?.is_favorite ?? false);
        },
        onSave: async () => {
          try {
            if (!isEditingDirty) {
              showSnackbar("No changes to save", "info");
              return;
            }
            // Saving CV
            await saveDocument(true);
            // Force a refresh of the CV data to ensure we have the latest version
            mutateCvData();
            showSnackbar("CV saved successfully", "success");
          } catch (_e) {
            showSnackbar("Failed to save CV", "error");
          }
        },
      }),
      [
        finalizeCvAction,
        downloadCvAction,
        duplicateCvAction,
        archiveCvAction,
        deleteCvAction,
        toggleFavoriteAction,
        isEditingDirty,
        saveDocument,
        showSnackbar,
        cvId,
        content?.is_favorite,
        mutateCvData,
      ]
    );

    const storeConfig = useMemo(() => {
      return {
        domainActions,
        storeId: cvId ? `cv-preview-${cvId}` : "cv-preview-default",
        initialShowToolbar: true,
        initialShowPageBreaks: false,
        initialEnableInlineEdit: false,
      };
    }, [domainActions, cvId]);

    const isLoading = isCvDataLoading;
    const error = cvDataError || editingError;

    return (
      <CvSwrWrapper
        isLoading={isLoading}
        error={error as Error | null}
        cvData={cvData || null}
        onRetry={() => cvId && mutateCvData()}
      >
        <CVPreviewProvider config={storeConfig}>
          <Box
            component="main"
            sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}
          >
            <CVPreviewToolbar cvData={cvData ?? undefined} />
            <LivePreview
              content={content}
              styles={cvStyles}
              styleRevision={styleRevision}
              previewType="cv"
              onContentChange={handleContentChange}
              isLoading={isLoading}
              error={error as Error | null}
              cvData={cvData ?? undefined}
              onSave={domainActions.onSave}
              isDirty={isEditingDirty}
            />
          </Box>
        </CVPreviewProvider>
      </CvSwrWrapper>
    );
  }
);

CVPreview.displayName = "CVPreview";

export default CVPreview;
