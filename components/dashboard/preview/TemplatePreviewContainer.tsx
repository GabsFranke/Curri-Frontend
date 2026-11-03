"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Box, Typography, Skeleton, Alert } from "@mui/material";
import { Error as ErrorIcon } from "@mui/icons-material";
import { StyleVariables, Template } from "@/types/style.types";
import { IframeRenderer } from "./IframeRenderer";
import {
  TemplateRenderer,
  PreviewContent,
  DEFAULT_PLACEHOLDER_DATA,
} from "./TemplateRenderer";
import { useTemplatePreviewStore, useTemplatePreviewStoreInstance } from "@/store/templatePreview/TemplatePreviewProvider";
import { selectZoom } from "@/store/templatePreview/selectors";
import { useComposedTemplate } from "@/hooks/useComposedTemplate";

export interface TemplatePreviewContainerProps {
  content: PreviewContent | null;
  styles: StyleVariables;
  styleRevision?: number;
  onContentChange?: (content: Partial<PreviewContent>) => void;
  onStyleChange?: (styles: Partial<StyleVariables>) => void;
  isLoading?: boolean;
  error?: Error | null;
  placeholderData?: Record<string, unknown>;
  additionalCSS?: string;
}

export const TemplatePreviewContainer: React.FC<
  TemplatePreviewContainerProps
> = ({
  content,
  styles,
  styleRevision,
  onContentChange,
  onStyleChange,
  isLoading = false,
  error = null,
  placeholderData,
  additionalCSS = "",
}) => {
  // Local state for rendering
  const [renderedHtml, setRenderedHtml] = useState<string>("");
  const [isHandlebarsReady, setIsHandlebarsReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isIframeReady, setIsIframeReady] = useState(false);

  // Get UI state from the TemplatePreviewStore
  const zoomLevel = useTemplatePreviewStore(selectZoom);
  const { setFitZoom } = useTemplatePreviewStoreInstance().getState();

  // Get template ID from content
  const templateId = useMemo(() => {
    if (!content) return null;
    return (content as Template).id || null;
  }, [content]);

  // Fetch composed template using the new hook
  const {
    composedTemplate,
    isLoading: isComposing,
    error: compositionError,
  } = useComposedTemplate(templateId);

  // Initialize Handlebars once globally (not per component instance)
  useEffect(() => {
    // Check if already initialized globally
    if ((window as unknown as { __handlebarsInitialized?: boolean }).__handlebarsInitialized) {
      setIsHandlebarsReady(true);
      return;
    }

    const initializeRenderer = async () => {
      try {
        await TemplateRenderer.initialize();
        (window as unknown as { __handlebarsInitialized?: boolean }).__handlebarsInitialized = true;
        setIsHandlebarsReady(true);
      } catch (err) {
        console.error("Failed to initialize template renderer:", err);
        setRenderError("Failed to load template engine");
      }
    };
    initializeRenderer();
  }, []);

  // Extract template data from composed template
  const templateData = useMemo(() => {
    if (!composedTemplate) {
      return {
        htmlTemplate: "",
        baseCSS: "",
        previewData: {},
      };
    }
    return TemplateRenderer.extractTemplateDataFromComposed(
      composedTemplate,
      placeholderData || DEFAULT_PLACEHOLDER_DATA
    );
  }, [composedTemplate, placeholderData]);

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

  const handleIframeReady = useCallback(() => setIsIframeReady(true), []);
  // Only a real iframe reload resets readiness. The srcDoc is stable, so an
  // HTML change must not reset it: no READY message would ever follow.
  const handleIframeReset = useCallback(() => setIsIframeReady(false), []);
  const handleIframeLoad = useCallback(() => {
    // Small delay to ensure iframe is fully ready before sending content
    setTimeout(() => setIsIframeReady(true), 100);
  }, []);
  const handleError = useCallback(
    (errorMessage: string) => setRenderError(errorMessage),
    []
  );
  const handleContentChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onContentChange) onContentChange(changes);
    },
    [onContentChange]
  );
  const handleStyleChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onStyleChange) onStyleChange(changes as Partial<StyleVariables>);
    },
    [onStyleChange]
  );

  // Show loading state while composing or initializing
  // Only show skeleton if we're actually loading and don't have data yet
  if ((isLoading || isComposing || !isHandlebarsReady) && !renderedHtml) {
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
        <ErrorIcon fontSize="large" sx={{ color: "error.main", mb: 2 }} />
        <Alert severity="error" sx={{ maxWidth: 600 }}>
          <Typography variant="h6" gutterBottom>
            Preview error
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
        <Typography variant="h5" gutterBottom sx={{ color: "text.secondary" }}>
          No Template Selected
        </Typography>
        <Typography variant="body1" sx={{ color: "text.secondary" }}>
          Select a template to see a live preview.
        </Typography>
      </Box>
    );
  }

  return (
    <IframeRenderer
      renderedHtml={renderedHtml}
      styles={styles}
      styleRevision={styleRevision}
      baseCSS={templateData.baseCSS}
      additionalCSS={additionalCSS}
      zoomLevel={zoomLevel}
      currentPage={1}
      // The same A4 sheets as the CV workspace
      showPageBreaks
      enableInlineEdit={false} // No inline edit in template view
      isTemplate={true}
      isIframeReady={isIframeReady}
      onIframeReady={handleIframeReady}
      onContentChange={handleContentChange}
      onStyleChange={handleStyleChange}
      onPageCountChange={() => {}} // No page count for templates
      onError={handleError}
      onIframeReset={handleIframeReset}
      onIframeLoad={handleIframeLoad}
      onFitZoom={setFitZoom}
    />
  );
};

export default TemplatePreviewContainer;
