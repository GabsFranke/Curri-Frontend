"use client";

import React, { useMemo, useCallback, useEffect } from "react";
import { produce, Draft } from "immer";
import { Box } from "@mui/material";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate, CvStatus } from "./types/cv.types";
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
import type { CvPreviewContentType } from "@/types/cv-content.types";
import {
  mapIframeChangeToAction,
  CvUpdateAction,
  IframeChangePayload,
} from "@/utils/cvUpdateUtils";

export interface CVPreviewProps {
  cvId: string;
  isFocused: boolean;
}

const applyCvUpdate = (
  draft: Draft<CvWithTemplate>,
  action: CvUpdateAction
) => {
  const { path, value } = action.payload;

  // Ensure top-level keys exist if the path targets them
  if (path.startsWith("preview_content") && !draft.preview_content) {
    draft.preview_content = {} as Draft<CvPreviewContentType>;
  }
  if (path.startsWith("section_metadata") && !draft.section_metadata) {
    draft.section_metadata = {};
  }

  const keys = path.split(".").filter(Boolean);
  if (keys.length === 0) return;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let current: any = draft;

  // A robust traversal logic for nested objects and arrays
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const nextKey = keys[i + 1];
    const isNextKeyNumeric = /^\d+$/.test(nextKey);

    // If the current level is undefined, create it
    if (current[key] === undefined || current[key] === null) {
      // This is the source of the error. We must check if current is an array before assigning a non-numeric key.
      if (Array.isArray(current)) {
        console.error(
          `Invalid attempt to set non-numeric key "${key}" on an array in path "${path}"`
        );
        return;
      }
      current[key] = isNextKeyNumeric ? [] : {};
    }

    // Move to the next level
    current = current[key];

    // If at any point the structure is not what we expect, stop.
    if (typeof current !== "object" || current === null) {
      console.error(`Invalid path: "${path}" at segment "${key}"`);
      return;
    }
  }

  const finalKey = keys[keys.length - 1];
  const finalIndex = parseInt(finalKey, 10);

  if (Array.isArray(current) && !isNaN(finalIndex)) {
    while (current.length <= finalIndex) {
      current.push(undefined);
    }
    current[finalIndex] = value;
  } else if (typeof current === "object" && current !== null) {
    current[finalKey] = value;
  } else {
    console.error(
      `Cannot set final value for path "${path}". Current is not a valid container.`
    );
  }
};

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
      setCvStatus: setCvStatusAction,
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
        console.log("CHANGES", changes);

        // Get the current document state directly from the store to ensure we have the latest data
        const currentDocState = getDocumentState(cvId);
        const currentContent =
          currentDocState?.current as CvWithTemplate | null;

        if (!currentContent) return;

        const action = mapIframeChangeToAction(
          changes as unknown as IframeChangePayload
        );

        if (!action) {
          console.warn("Invalid content change payload received:", changes);
          return;
        }

        const updatedCv = produce(currentContent, (draft) => {
          applyCvUpdate(draft as Draft<CvWithTemplate>, action);
        });

        console.log("CHANGES - updatedCv", updatedCv);

        updateDocument(updatedCv);
      },
      [updateDocument, getDocumentState, cvId]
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

            // After successful save, always set status to PREVIEW_READY
            // This allows users to finalize again even if the CV was previously finalized
            try {
              await setCvStatusAction(cvId, CvStatus.PREVIEW_READY);
              showSnackbar(
                "CV saved successfully and ready for finalization",
                "success"
              );
            } catch (statusError) {
              // If status update fails, still show save success but log the error
              console.error(
                "Failed to update CV status after save:",
                statusError
              );
              showSnackbar("CV saved successfully", "success");
            }

            // Force a refresh of the CV data to ensure we have the latest version
            mutateCvData();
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
        setCvStatusAction,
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
