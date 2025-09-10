"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Box, Typography, Skeleton, Alert } from "@mui/material";
import { Error as ErrorIcon } from "@mui/icons-material";
import { IStyleVariables } from "@/types/style.types";
import { PreviewToolbar } from "./PreviewToolbar";
import { IframeRenderer } from "./IframeRenderer";
import {
  TemplateRenderer,
  PreviewContent,
  DEFAULT_PLACEHOLDER_DATA,
} from "./TemplateRenderer";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import { ZoomLevel } from "@/store/cvPreview/types";

export interface PreviewContainerProps {
  /** Content to render (CV or Template) */
  content: PreviewContent | null;
  /** Style variables to apply */
  styles: IStyleVariables;
  /** Style revision for reactivity tracking */
  styleRevision?: number;
  /** Whether this is a template preview (affects data source) */
  isTemplate?: boolean;
  /** Callback when content changes through inline editing */
  onContentChange?: (content: Partial<PreviewContent>) => void;
  /** Callback when styles change */
  onStyleChange?: (styles: Partial<IStyleVariables>) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Error state */
  error?: Error | null;
  /** Custom placeholder data for template previews */
  placeholderData?: Record<string, unknown>;
  /** Additional CSS to inject */
  additionalCSS?: string;
  /** CV Data for actions */
  cvData?: CvWithTemplate;
  onSave?: () => Promise<void>;

  // New props to replace store dependency
  zoomLevel: ZoomLevel;
  currentPage: number;
  showPageBreaks: boolean;
  inlineEditMode: boolean;
  showToolbar: boolean;
  setTotalPages: (pages: number) => void;
  setError: (error: string | null) => void;

  // Props for PreviewToolbar that are not available in TemplatePreview
  totalPages?: number;
  isFinalizing?: boolean;
  isPerformingAction?: boolean;
  setZoom?: (zoom: ZoomLevel) => void;
  zoomIn?: () => void;
  zoomOut?: () => void;
  resetZoom?: () => void;
  nextPage?: () => void;
  prevPage?: () => void;
  togglePageBreaks?: () => void;
  toggleInlineEdit?: () => void;
  finalize?: () => Promise<void>;
  download?: () => Promise<void>;
  toggleFavorite?: () => Promise<void>;
  duplicate?: () => Promise<void>;
  archive?: () => Promise<void>;
  delete?: () => Promise<void>;
}

export const PreviewContainer: React.FC<PreviewContainerProps> = ({
  content,
  styles,
  styleRevision,
  isTemplate = false,
  onContentChange,
  onStyleChange,
  isLoading = false,
  error = null,
  placeholderData,
  additionalCSS = "",
  cvData,
  onSave,
  // Destructure new props
  zoomLevel,
  currentPage,
  showPageBreaks,
  inlineEditMode,
  showToolbar,
  setTotalPages,
  setError,
  // Default values for optional props
  totalPages = 1,
  isFinalizing = false,
  isPerformingAction = false,
  setZoom = () => {},
  zoomIn = () => {},
  zoomOut = () => {},
  resetZoom = () => {},
  nextPage = () => {},
  prevPage = () => {},
  togglePageBreaks = () => {},
  toggleInlineEdit = () => {},
  finalize = async () => {},
  download = async () => {},
  toggleFavorite = async () => {},
  duplicate = async () => {},
  archive = async () => {},
  delete: deleteCv = async () => {},
}) => {
  // Local state for rendering
  const [renderedHtml, setRenderedHtml] = useState<string>("");
  const [isHandlebarsReady, setIsHandlebarsReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isIframeReady, setIsIframeReady] = useState(false);

  // Initialize TemplateRenderer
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

  // Extract template data
  const templateData = useMemo(() => {
    return TemplateRenderer.extractTemplateData(
      content,
      isTemplate,
      placeholderData || DEFAULT_PLACEHOLDER_DATA
    );
  }, [content, isTemplate, placeholderData]);

  // Render HTML content when data changes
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

  // Reset iframe ready state when content changes
  useEffect(() => {
    setIsIframeReady(false);
  }, [renderedHtml]);

  // Update store when render error changes
  useEffect(() => {
    setError(renderError);
  }, [renderError, setError]);

  const handleIframeReady = useCallback(() => {
    setIsIframeReady(true);
  }, []);

  const handleContentChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onContentChange) {
        onContentChange(changes);
      }
    },
    [onContentChange]
  );

  const handleStyleChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onStyleChange) {
        onStyleChange(changes as Partial<IStyleVariables>);
      }
    },
    [onStyleChange]
  );

  const handlePageCountChange = useCallback(
    (pages: number) => {
      setTotalPages(pages);
    },
    [setTotalPages]
  );

  const handleError = useCallback((errorMessage: string) => {
    setRenderError(errorMessage);
  }, []);

  // Loading state
  if (isLoading || !isHandlebarsReady) {
    return (
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <PreviewToolbar
          cvData={cvData}
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          showToolbar={showToolbar}
          showPageBreaks={showPageBreaks}
          enableInlineEdit={inlineEditMode}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
        <Box sx={{ flex: 1, p: 3 }}>
          <Skeleton variant="rectangular" height="100%" />
        </Box>
      </Box>
    );
  }

  // Error state
  if (error || renderError) {
    return (
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <PreviewToolbar
          cvData={cvData}
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          showToolbar={showToolbar}
          showPageBreaks={showPageBreaks}
          enableInlineEdit={inlineEditMode}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            p: 3,
          }}
        >
          <ErrorIcon sx={{ fontSize: 48, color: "error.main", mb: 2 }} />
          <Alert severity="error" sx={{ maxWidth: 600 }}>
            <Typography variant="h6" gutterBottom>
              Preview Error
            </Typography>
            <Typography variant="body2">
              {error?.message ||
                renderError ||
                "An unexpected error occurred while rendering the preview."}
            </Typography>
          </Alert>
        </Box>
      </Box>
    );
  }

  // No content state
  if (!content) {
    return (
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <PreviewToolbar
          cvData={cvData}
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          showToolbar={showToolbar}
          showPageBreaks={showPageBreaks}
          enableInlineEdit={inlineEditMode}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            p: 3,
            textAlign: "center",
          }}
        >
          <Typography variant="h5" color="text.secondary" gutterBottom>
            No {isTemplate ? "Template" : "CV"} Selected
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {isTemplate
              ? "Select a template to see a live preview with sample data."
              : "Select a CV from the sidebar to see a detailed preview."}
          </Typography>
        </Box>
      </Box>
    );
  }

  // Main preview render
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
      }}
    >
      {showToolbar && (
        <PreviewToolbar
          cvData={cvData}
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          showToolbar={showToolbar}
          showPageBreaks={showPageBreaks}
          enableInlineEdit={inlineEditMode}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
      )}
      <IframeRenderer
        renderedHtml={renderedHtml}
        styles={styles}
        styleRevision={styleRevision}
        baseCSS={templateData.baseCSS}
        additionalCSS={additionalCSS}
        zoomLevel={zoomLevel}
        currentPage={currentPage}
        showPageBreaks={showPageBreaks}
        enableInlineEdit={inlineEditMode}
        isTemplate={isTemplate}
        isIframeReady={isIframeReady}
        onIframeReady={handleIframeReady}
        onContentChange={handleContentChange}
        onStyleChange={handleStyleChange}
        onPageCountChange={handlePageCountChange}
        onError={handleError}
        onSave={onSave}
      />
    </Box>
  );
};

export default PreviewContainer;
