"use client";

import React, { useMemo, useCallback, useEffect, useRef } from "react";
import { Box } from "@mui/material";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate } from "./types/cv.types";
import { StyleVariables } from "@/types/style.types";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { useEditingData } from "@/hooks/useEditingData";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useCvStructureStore } from "@/store/cvStructureStore";
import {
  selectCleanupDocument,
  selectDocument,
  selectGetDocumentState,
  selectInitializeDocument,
  selectToolbarVisible,
  selectToolbarPosition,
  selectIsEditingMode,
  selectTargetElementId,
} from "@/store/documentEditingStore/selectors";
import { DocumentData } from "@/store/documentEditingStore/types";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvData } from "@/hooks/useCvData";
import { useResolvedCvData } from "@/hooks/useResolvedCvData";
import { useCvActions } from "@/hooks/useCvActions";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import CVPreviewToolbar from "./CVPreviewToolbar";
import ActionToolbar from "@/components/dashboard/editor/inline-edit/ActionToolbar";
import { useIframeBridge, ElementHoverPayload } from "@/hooks/useIframeBridge";
import LivePreview from "../preview/LivePreview";

export interface CVPreviewProps {
  cvId: string;
  isFocused: boolean;
}

const CVPreview: React.FC<CVPreviewProps> = React.memo(
  ({ cvId, isFocused }) => {
    const { showSnackbar } = useSnackbar();
    const iframeContainerRef = useRef<HTMLDivElement>(null);

    // Create a ref for the iframe element to use with useIframeBridge
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    // Update the iframeRef when the iframe is rendered
    useEffect(() => {
      const updateIframeRef = () => {
        const iframe = iframeContainerRef.current?.querySelector("iframe");
        if (iframe && iframe !== iframeRef.current) {
          iframeRef.current = iframe;
        }
      };

      // Initial update
      updateIframeRef();

      // Set up a MutationObserver to detect when the iframe is added or changed
      const observer = new MutationObserver((mutations) => {
        // Check if any mutation added or changed an iframe
        const hasIframeChange = mutations.some((mutation) =>
          Array.from(mutation.addedNodes).some(
            (node) =>
              node.nodeName === "IFRAME" ||
              (node.nodeName === "#text" &&
                node.textContent?.includes("iframe"))
          )
        );

        if (hasIframeChange) {
          // Delay slightly to ensure iframe is fully rendered
          setTimeout(updateIframeRef, 100);
        }
      });

      if (iframeContainerRef.current) {
        observer.observe(iframeContainerRef.current, {
          childList: true,
          subtree: true,
          attributes: false,
          characterData: true,
        });
      }

      // Also check periodically as a fallback
      const interval = setInterval(updateIframeRef, 1000);

      return () => {
        observer.disconnect();
        clearInterval(interval);
      };
    }, []);

    // Initialize the useIframeBridge hook
    const { sendEditModeToggle } = useIframeBridge(iframeRef, {});

    // Centralized function to toggle edit mode in iframe
    const toggleIframeEditMode = useCallback(
      (elementId: string, enabled: boolean) => {
        sendEditModeToggle(elementId, enabled);
      },
      [sendEditModeToggle]
    );

    // Fetch read-only data and actions using useCvData
    const {
      data: cvData,
      isLoading: isCvDataLoading,
      error: cvDataError,
      mutate: mutateCvData,
    } = useCvData(cvId, isFocused);

    // Fetch resolved content using the new endpoint
    const {
      data: resolvedData,
      isLoading: isResolvedLoading,
      error: resolvedError,
      mutate: mutateResolvedData,
    } = useResolvedCvData(cvId, isFocused);

    // Merge resolved content with CV metadata
    const mergedCvData = useMemo(() => {
      if (!cvData) return null;
      if (!resolvedData) return cvData;

      // Merge resolved content into preview_content field
      return {
        ...cvData,
        preview_content: resolvedData.content,
      };
    }, [cvData, resolvedData]);

    // Show warnings from resolved content if any
    useEffect(() => {
      if (resolvedData?.warnings && resolvedData.warnings.length > 0) {
        resolvedData.warnings.forEach((warning) => {
          showSnackbar(warning, "warning");
        });
      }
    }, [resolvedData?.warnings, showSnackbar]);

    // Watch for structure changes and refresh resolved content
    const structureRevision = useCvStructureStore((state) => state.structureRevision);
    const structureCvId = useCvStructureStore((state) => state.cvId);
    
    useEffect(() => {
      // Only refresh if the structure change is for the current CV
      if (structureCvId === cvId && structureRevision > 0) {
        mutateResolvedData();
      }
    }, [structureRevision, structureCvId, cvId, mutateResolvedData]);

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
      saveDocument,
      styleRevision,
      contentRevision,
    } = useEditingData({
      documentId: cvId,
      documentType: "cv",
    });

    // Watch for content changes (inline edits) and refresh resolved content
    useEffect(() => {
      // Refresh resolved content when contentRevision changes
      // This ensures we get the latest overrides from the server
      if (contentRevision > 0) {
        mutateResolvedData();
      }
    }, [contentRevision, mutateResolvedData]);

    // Select state and actions using pre-built, stable selectors
    const content = useDocumentEditingStore(
      selectDocument(cvId)
    ) as CvWithTemplate | null;
    const initializeDocument = useDocumentEditingStore(
      selectInitializeDocument
    );
    const cleanupDocument = useDocumentEditingStore(selectCleanupDocument);
    const getDocumentState = useDocumentEditingStore(selectGetDocumentState);

    // Inline edit state selectors
    const toolbarVisible = useDocumentEditingStore(selectToolbarVisible(cvId));
    const toolbarPosition = useDocumentEditingStore(
      selectToolbarPosition(cvId)
    );
    const isEditingMode = useDocumentEditingStore(selectIsEditingMode(cvId));
    const targetElementId = useDocumentEditingStore(
      selectTargetElementId(cvId)
    );

    // Inline edit actions
    const {
      showToolbar,
      hideToolbar,
      startEdit,
      saveEdit,
      deleteElement,
      cancelEdit,
    } = useDocumentEditingStore();

    // Track the previous cvId to handle document switching
    const prevCvIdRef = useRef<string | null>(null);

    // Initialize the document in the editing store once it's fetched,
    // but only if it hasn't been initialized yet.
    useEffect(() => {
      // Clean up previous document if cvId changed
      if (prevCvIdRef.current && prevCvIdRef.current !== cvId) {
        cleanupDocument(prevCvIdRef.current);
      }

      // Update the ref with current cvId
      prevCvIdRef.current = cvId;

      const docState = getDocumentState(cvId);
      if (mergedCvData && !docState) {
        initializeDocument(cvId, mergedCvData as unknown as DocumentData, "cv");
      }

      // Cleanup the document from the store on unmount
      return () => {
        cleanupDocument(cvId);
      };
    }, [cvId, mergedCvData, initializeDocument, cleanupDocument, getDocumentState]);

    // Position calculation logic for ActionToolbar
    const calculateToolbarPosition = useCallback(
      (elementBounds: {
        x: number;
        y: number;
        width: number;
        height: number;
      }): { x: number; y: number } => {
        if (!iframeContainerRef.current) {
          return { x: elementBounds.x, y: elementBounds.y };
        }

        const iframe = iframeContainerRef.current.querySelector("iframe");

        if (!iframe) {
          return { x: elementBounds.x, y: elementBounds.y };
        }

        const iframeRect = iframe.getBoundingClientRect();

        // Get zoom level from iframe transform
        const transform = window.getComputedStyle(iframe).transform;
        let zoomLevel = 1;
        if (transform && transform !== "none") {
          const matrix = transform.match(/matrix\(([^)]+)\)/);
          if (matrix) {
            const values = matrix[1]
              .split(",")
              .map((v) => parseFloat(v.trim()));
            zoomLevel = values[0]; // scaleX value
          }
        }

        // Convert iframe-relative coordinates to parent-relative coordinates
        const scaledX = elementBounds.x * zoomLevel;
        const scaledY = elementBounds.y * zoomLevel;

        // Calculate position relative to the viewport
        const x =
          iframeRect.left + scaledX + elementBounds.width * zoomLevel - 80; // Position at top-right of element
        const y = iframeRect.top + scaledY - 40; // Position above element

        // Ensure toolbar stays within viewport
        const toolbarWidth = 80;
        const toolbarHeight = 40;
        const padding = 8;

        let adjustedX = x;
        let adjustedY = y;

        // Adjust horizontal position if toolbar would overflow viewport
        if (adjustedX + toolbarWidth > window.innerWidth) {
          adjustedX = window.innerWidth - toolbarWidth - padding;
        }
        if (adjustedX < padding) {
          adjustedX = padding;
        }

        // Adjust vertical position if toolbar would overflow viewport
        if (adjustedY < toolbarHeight + padding) {
          adjustedY =
            iframeRect.top +
            scaledY +
            elementBounds.height * zoomLevel +
            padding; // Position below element instead
        }
        if (adjustedY + toolbarHeight > window.innerHeight) {
          adjustedY = window.innerHeight - toolbarHeight - padding;
        }

        return { x: adjustedX, y: adjustedY };
      },
      []
    );

    // Handle element hover events from iframe
    const handleElementHover = useCallback(
      (
        elementId: string,
        bounds: { x: number; y: number; width: number; height: number },
        viewport: ElementHoverPayload["viewport"],
        isDeletable?: boolean,
        deletableElementId?: string
      ) => {
        const position = calculateToolbarPosition(bounds);
        showToolbar(cvId, elementId, position, isDeletable, deletableElementId);
      },
      [cvId, showToolbar, calculateToolbarPosition]
    );

    // Handle element leave events from iframe
    const handleElementLeave = useCallback(() => {
      hideToolbar(cvId);
    }, [cvId, hideToolbar]);

    // Handle element double-click events from iframe (immediate edit mode)
    const handleElementDoubleClick = useCallback(
      (elementId: string) => {
        // Start edit mode immediately - original content will be extracted from document
        startEdit(cvId, elementId);
        toggleIframeEditMode(elementId, true);
      },
      [cvId, startEdit, toggleIframeEditMode]
    );

    // Handle edit save events from iframe
    const handleEditSave = useCallback(
      (elementId: string, content: string) => {
        // Save the edit
        saveEdit(cvId, elementId, content);

        // Disable edit mode in iframe
        toggleIframeEditMode(elementId, false);
      },
      [cvId, saveEdit, toggleIframeEditMode]
    );

    // Handle edit cancel events from iframe
    const handleEditCancel = useCallback(
      (elementId: string) => {
        // Cancel the edit
        cancelEdit(cvId);

        // Disable edit mode in iframe
        toggleIframeEditMode(elementId, false);
      },
      [cvId, cancelEdit, toggleIframeEditMode]
    );

    // Calculate effective styles from the document in the store
    const cvStyles = useMemo((): StyleVariables => {
      const source = content || mergedCvData;
      return getEffectiveStyles(
        source?.template?.style_variables,
        source?.style_overrides
      );
    }, [content, mergedCvData]);

    // ActionToolbar event handlers
    const handleToolbarEdit = useCallback(() => {
      if (targetElementId) {
        // Start edit mode - original content will be extracted from document
        startEdit(cvId, targetElementId);

        // Enable edit mode in iframe
        toggleIframeEditMode(targetElementId, true);
      }
    }, [cvId, startEdit, targetElementId, toggleIframeEditMode]);

    const handleToolbarDelete = useCallback(
      (_elementId: string) => {
        // Delete the inline content (the editable element itself)
        if (targetElementId) {
          deleteElement(cvId, targetElementId);
        }
      },
      [cvId, deleteElement, targetElementId]
    );

    const handleToolbarDeleteContainer = useCallback(
      (containerId: string) => {
        // Delete the entire container (data-deletable-item)
        const containerIdToDelete =
          useDocumentEditingStore.getState().documents.get(cvId)?.inlineEdit
            .deletableElementId || containerId;
        if (containerIdToDelete) {
          deleteElement(cvId, containerIdToDelete);
        }
      },
      [cvId, deleteElement]
    );

    const handleToolbarSave = useCallback(() => {
      if (targetElementId) {
        // This will be called when the user clicks the save button in the toolbar
        // The actual content will be provided by the iframe via handleEditSave
        // For now, we'll send a message to the iframe to trigger a save
        const iframe = iframeContainerRef.current?.querySelector("iframe");
        if (iframe && iframe.contentWindow) {
          iframe.contentWindow.postMessage(
            {
              type: "TRIGGER_SAVE",
              payload: { elementId: targetElementId },
            },
            window.origin
          );
        }
      }
    }, [targetElementId]);

    const handleToolbarCancel = useCallback(() => {
      if (targetElementId) {
        // Disable edit mode in iframe
        toggleIframeEditMode(targetElementId, false);
      }

      cancelEdit(cvId);
    }, [cvId, cancelEdit, targetElementId, toggleIframeEditMode]);

    // Handle content changes from iframe editing
    const handleContentChange = useCallback(
      (_changes: Record<string, unknown>) => {
        // Legacy iframe change format is no longer supported
        // All content changes should now go through the inline edit system
        return;
      },
      []
    );

    // Create a ref to always have the current cvId
    const cvIdRef = useRef(cvId);
    useEffect(() => {
      cvIdRef.current = cvId;
    }, [cvId]);

    // Create domain actions for store injection
    // Use refs to ensure actions always use the current cvId
    const domainActions: CVPreviewDomainActions = useMemo(
      () => ({
        onFinalize: async () => {
          const currentCvId = cvIdRef.current;
          if (currentCvId) {
            await finalizeCvAction(currentCvId);
            mutateCvData();
            mutateResolvedData();
          }
        },
        onDownload: async () => {
          const currentCvId = cvIdRef.current;
          if (currentCvId) await downloadCvAction(currentCvId);
        },
        onDuplicate: async () => {
          const currentCvId = cvIdRef.current;
          if (currentCvId) await duplicateCvAction(currentCvId);
        },
        onArchive: async () => {
          const currentCvId = cvIdRef.current;
          if (currentCvId) await archiveCvAction(currentCvId);
        },
        onDelete: async () => {
          const currentCvId = cvIdRef.current;
          if (currentCvId) await deleteCvAction(currentCvId);
        },
        onToggleFavorite: async () => {
          const currentCvId = cvIdRef.current;
          if (currentCvId)
            await toggleFavoriteAction(
              currentCvId,
              content?.is_favorite ?? false
            );
        },
        onSave: async () => {
          try {
            if (!isEditingDirty) {
              showSnackbar("No changes to save", "info");
              return;
            }

            // Saving CV - backend will automatically set status to DRAFT
            await saveDocument(true);

            showSnackbar("CV saved successfully", "success");

            // Force a refresh of the CV data to ensure we have the latest version
            mutateCvData();
            mutateResolvedData();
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
        content?.is_favorite,
        mutateCvData,
        mutateResolvedData,
      ]
    );

    const storeConfig = useMemo(() => {
      return {
        domainActions,
        storeId: cvId ? `cv-preview-${cvId}` : "cv-preview-default",
        initialShowToolbar: true,
        initialShowPageBreaks: false,
        initialEnableInlineEdit: false,
        // Add iframe event handlers for inline editing
        iframeEventHandlers: {
          onElementHover: handleElementHover,
          onElementLeave: handleElementLeave,
          onElementDoubleClick: handleElementDoubleClick,
          onEditSave: handleEditSave,
          onEditCancel: handleEditCancel,
        },
      };
    }, [
      domainActions,
      cvId,
      handleElementHover,
      handleElementLeave,
      handleElementDoubleClick,
      handleEditSave,
      handleEditCancel,
    ]);

    const isLoading = isCvDataLoading || isResolvedLoading;
    const error = cvDataError || resolvedError || editingError;

    return (
      <CvSwrWrapper
        isLoading={isLoading}
        error={error as Error | null}
        cvData={mergedCvData || null}
        onRetry={() => {
          if (cvId) {
            mutateCvData();
            mutateResolvedData();
          }
        }}
      >
        <CVPreviewProvider config={storeConfig}>
          <Box
            component="main"
            sx={{
              display: "flex",
              flexDirection: "column",
              flexGrow: 1,
              position: "relative",
              backgroundColor: "white",
            }}
          >
            <CVPreviewToolbar
              cvData={mergedCvData ?? undefined}
              onEditModeCancel={(elementId) => {
                // Disable edit mode in iframe
                toggleIframeEditMode(elementId, false);
              }}
            />
            <Box
              ref={iframeContainerRef}
              sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}
            >
              <LivePreview
                content={content}
                styles={cvStyles}
                styleRevision={styleRevision}
                contentRevision={contentRevision}
                previewType="cv"
                onContentChange={handleContentChange}
                isLoading={isLoading}
                error={error as Error | null}
                cvData={mergedCvData ?? undefined}
                onSave={domainActions.onSave}
                isDirty={isEditingDirty}
                // Pass iframe event handlers
                onElementHover={handleElementHover}
                onElementLeave={handleElementLeave}
                onElementDoubleClick={handleElementDoubleClick}
                onEditSave={handleEditSave}
                onEditCancel={handleEditCancel}
              />
            </Box>

            {/* ActionToolbar positioned absolutely over the iframe */}
            <ActionToolbar
              visible={toolbarVisible}
              position={toolbarPosition}
              isEditingMode={isEditingMode}
              canDelete={true} // TODO: Implement logic to determine if element can be deleted
              isDeletable={
                !!useDocumentEditingStore.getState().documents.get(cvId)
                  ?.inlineEdit.deletableElementId
              }
              deletableElementId={
                useDocumentEditingStore.getState().documents.get(cvId)
                  ?.inlineEdit.deletableElementId
              }
              onEdit={handleToolbarEdit}
              onDelete={handleToolbarDelete}
              onDeleteContainer={handleToolbarDeleteContainer}
              onSave={handleToolbarSave}
              onCancel={handleToolbarCancel}
              iframeContainerRef={iframeContainerRef}
              _zoomLevel={1} // Will be calculated dynamically in ActionToolbar from iframe transform
            />
          </Box>
        </CVPreviewProvider>
      </CvSwrWrapper>
    );
  }
);

CVPreview.displayName = "CVPreview";

export default CVPreview;
