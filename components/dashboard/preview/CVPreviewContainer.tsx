"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Box, Typography, Skeleton, Alert } from "@mui/material";
import { Error as ErrorIcon } from "@mui/icons-material";
import { StyleVariables, Template } from "@/types/style.types";
import { IframeRenderer } from "@/components/dashboard/preview/IframeRenderer";
import {
  TemplateRenderer,
  PreviewContent,
} from "@/components/dashboard/preview/TemplateRenderer";
import {
  useCVPreviewStore,
  useCVPreviewStoreInstance,
} from "@/store/cvPreview/CVPreviewProvider";
import * as selectors from "@/store/cvPreview/selectors";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { useComposedTemplate } from "@/hooks/useComposedTemplate";

export interface CVPreviewContainerProps {
  content: PreviewContent | null;
  styles: StyleVariables;
  styleRevision?: number;
  contentRevision?: number;
  onContentChange?: (content: Partial<PreviewContent>) => void;
  onStyleChange?: (styles: Partial<StyleVariables>) => void;
  isLoading?: boolean;
  error?: Error | null;
  additionalCSS?: string;
  onSave?: () => Promise<void>;
  isDirty?: boolean;
  /** Iframe event handlers for inline editing */
  onElementHover?: (
    elementId: string,
    bounds: { x: number; y: number; width: number; height: number },
    viewport?: {
      width: number;
      height: number;
      scrollX: number;
      scrollY: number;
    },
    isDeletable?: boolean,
    deletableElementId?: string
  ) => void;
  onElementLeave?: () => void;
  onElementDoubleClick?: (elementId: string) => void;
  onEditSave?: (elementId: string, content: string) => void;
  onEditCancel?: (elementId: string) => void;
}

export const CVPreviewContainer: React.FC<CVPreviewContainerProps> = ({
  content,
  styles,
  styleRevision,
  onContentChange,
  onStyleChange,
  isLoading = false,
  error = null,
  additionalCSS = "",
  onSave,
  isDirty,
  onElementHover,
  onElementLeave,
  onElementDoubleClick,
  onEditSave,
  onEditCancel,
}) => {
  // Local state for rendering
  const [renderedHtml, setRenderedHtml] = useState<string>("");
  const [isHandlebarsReady, setIsHandlebarsReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isIframeReady, setIsIframeReady] = useState(false);
  const [currentTemplateId, setCurrentTemplateId] = useState<string | null>(
    null
  );

  // Get UI state from the CVPreviewStore using individual selectors
  const zoomLevel = useCVPreviewStore(selectors.selectZoom);
  const currentPage = useCVPreviewStore(selectors.selectCurrentPage);
  const showPageBreaks = useCVPreviewStore(selectors.selectShowPageBreaks);
  const inlineEditMode = useCVPreviewStore(selectors.selectEnableInlineEdit);
  const storeInstance = useCVPreviewStoreInstance();
  const { setTotalPages, setError } = storeInstance.getState();

  // Get template ID from CV content
  const templateId = useMemo(() => {
    if (!content) return null;
    const cvContent = content as CvWithTemplate;
    return cvContent.template?.id || null;
  }, [content]);

  // Fetch composed template using the new hook
  const {
    composedTemplate,
    isLoading: isComposing,
    error: compositionError,
  } = useComposedTemplate(templateId);

  useEffect(() => {
    const initializeRenderer = async () => {
      try {
        await TemplateRenderer.initialize();
        setIsHandlebarsReady(true);
      } catch (err) {
        console.error("Failed to initialize template renderer:", err);
        setRenderError("Failed to load template engine");
      }
    };
    initializeRenderer();
  }, []);

  // Extract template data from composed template or fall back to legacy method
  const templateData = useMemo(() => {
    if (composedTemplate && content) {
      // Use new composed template architecture
      return TemplateRenderer.extractTemplateDataFromCV(
        content as CvWithTemplate,
        composedTemplate
      );
    } else {
      // Fall back to legacy method for backward compatibility
      return TemplateRenderer.extractTemplateData(
        content,
        false // isTemplate is always false here
      );
    }
  }, [composedTemplate, content]);

  // Detect template changes to update the key for iframe remount
  useEffect(() => {
    const templateId =
      (content as CvWithTemplate)?.template?.id ??
      (content as Template)?.id ??
      "";

    if (templateId !== currentTemplateId) {
      setCurrentTemplateId(templateId);
      // Reset iframe ready state when template changes
      // The iframe will be remounted due to key change
      setIsIframeReady(false);
    }
  }, [content, currentTemplateId]);

  useEffect(() => {
    if (!isHandlebarsReady || !templateData.htmlTemplate) {
      return;
    }

    const renderResult = TemplateRenderer.renderTemplate(
      templateData.htmlTemplate,
      templateData.previewData
    );
    if (renderResult.error) {
      setRenderError(renderResult.error);
      setRenderedHtml("");
    } else {
      setRenderedHtml(renderResult.html);
      setRenderError(null);
    }
  }, [isHandlebarsReady, templateData]);

  useEffect(() => {
    setError(renderError);
  }, [renderError, setError]);

  const handleIframeReady = useCallback(() => {
    setIsIframeReady(true);
  }, []);

  const handleError = useCallback(
    (errorMessage: string) => setRenderError(errorMessage),
    [setRenderError]
  );

  const handlePageCountChange = useCallback(
    (pages: number) => setTotalPages(pages),
    [setTotalPages]
  );

  const handleContentChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onContentChange) {
        onContentChange(changes);
      } else {
        console.error(
          "[CVPreviewContainer] No onContentChange handler available!"
        );
      }
    },
    [onContentChange]
  );

  const handleStyleChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onStyleChange) onStyleChange(changes as Partial<StyleVariables>);
    },
    [onStyleChange]
  );

  const handleIframeReset = useCallback(() => {
    setIsIframeReady(false);
  }, []);

  const handleIframeLoad = useCallback(() => {
    // Small delay to ensure iframe is fully ready before sending content
    setTimeout(() => {
      setIsIframeReady(true);
    }, 100);
  }, []);

  // Show loading state while composing or initializing
  if (isLoading || isComposing || !isHandlebarsReady) {
    return <Skeleton variant="rectangular" height="100%" />;
  }

  // Show error state for any errors
  if (error || compositionError || renderError) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          height: "100%",
        }}
      >
        <ErrorIcon sx={{ fontSize: 48, color: "error.main", mb: 2 }} />
        <Alert severity="error" sx={{ maxWidth: 600 }}>
          <Typography variant="h6" gutterBottom>
            Preview Error
          </Typography>
          <Typography variant="body2">
            {error?.message ||
              compositionError?.message ||
              renderError ||
              "An unexpected error occurred."}
          </Typography>
        </Alert>
      </Box>
    );
  }

  if (!content) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          textAlign: "center",
          height: "100%",
        }}
      >
        <Typography variant="h5" color="text.secondary" gutterBottom>
          No CV Selected
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Select a CV to see a detailed preview.
        </Typography>
      </Box>
    );
  }

  return (
    <IframeRenderer
      key={currentTemplateId || "default"} // Force remount when template changes
      renderedHtml={renderedHtml}
      styles={styles}
      styleRevision={styleRevision}
      baseCSS={templateData.baseCSS}
      additionalCSS={additionalCSS}
      zoomLevel={zoomLevel}
      currentPage={currentPage}
      showPageBreaks={showPageBreaks}
      enableInlineEdit={inlineEditMode}
      isTemplate={false}
      isIframeReady={isIframeReady}
      onIframeReady={handleIframeReady}
      onContentChange={handleContentChange}
      onStyleChange={handleStyleChange}
      onPageCountChange={handlePageCountChange}
      onError={handleError}
      onIframeReset={handleIframeReset}
      onIframeLoad={handleIframeLoad}
      onSave={onSave}
      isDirty={isDirty}
      onElementHover={onElementHover}
      onElementLeave={onElementLeave}
      onElementDoubleClick={onElementDoubleClick}
      onEditSave={onEditSave}
      onEditCancel={onEditCancel}
    />
  );
};

export default CVPreviewContainer;
