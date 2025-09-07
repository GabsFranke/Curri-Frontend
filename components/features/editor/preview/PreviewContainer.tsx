"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Box, Typography, Skeleton, Alert } from "@mui/material";
import { Error as ErrorIcon } from "@mui/icons-material";
import { IStyleVariables } from "@/types/style.types";
import { PreviewToolbar, ZoomLevel } from "./PreviewToolbar";
import { IframeRenderer } from "./IframeRenderer";
import {
  TemplateRenderer,
  PreviewContent,
  DEFAULT_PLACEHOLDER_DATA,
} from "./TemplateRenderer";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";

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
  /** Whether inline editing is enabled */
  enableInlineEdit?: boolean;
  /** Whether to show the preview toolbar */
  showToolbar?: boolean;
  /** Custom placeholder data for template previews */
  placeholderData?: Record<string, unknown>;
  /** Additional CSS to inject */
  additionalCSS?: string;
  /** CV Data for actions */
  cvData?: CvWithTemplate;
  /** Callback for finalizing CV */
  onFinalize?: () => Promise<void>;
  /** Callback for downloading CV */
  onDownload?: () => Promise<void>;
  /** Callback for toggling favorite status */
  onToggleFavorite?: () => Promise<void>;
  /** Callback for duplicating CV */
  onDuplicate?: () => Promise<void>;
  /** Callback for archiving CV */
  onArchive?: () => Promise<void>;
  /** Callback for deleting CV */
  onDelete?: () => Promise<void>;
  /** Loading state for finalizing action */
  isFinalizing?: boolean;
  /** General loading state for actions */
  isPerformingAction?: boolean;
  onSave?: () => Promise<void>;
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
  enableInlineEdit = false,
  showToolbar = true,
  placeholderData,
  additionalCSS = "",
  cvData,
  onFinalize,
  onDownload,
  onToggleFavorite,
  onDuplicate,
  onArchive,
  onDelete,
  isFinalizing = false,
  isPerformingAction = false,
  onSave,
}) => {
  // State
  const [renderedHtml, setRenderedHtml] = useState<string>("");
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showPageBreaks, setShowPageBreaks] = useState(true);
  const [isHandlebarsReady, setIsHandlebarsReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isIframeReady, setIsIframeReady] = useState(false);
  const [inlineEditMode, setInlineEditMode] = useState(enableInlineEdit);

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

  // Update inline edit mode state when prop changes
  useEffect(() => {
    setInlineEditMode(enableInlineEdit);
  }, [enableInlineEdit]);

  // Event handlers
  const handleZoomChange = useCallback((level: ZoomLevel) => {
    setZoomLevel(level);
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageBreakToggle = useCallback((show: boolean) => {
    setShowPageBreaks(show);
  }, []);

  const handleInlineEditToggle = useCallback((enabled: boolean) => {
    setInlineEditMode(enabled);
  }, []);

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

  const handlePageCountChange = useCallback((pages: number) => {
    setTotalPages(pages);
  }, []);

  const handleError = useCallback((errorMessage: string) => {
    setRenderError(errorMessage);
  }, []);

  // Loading state
  if (isLoading || !isHandlebarsReady) {
    return (
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <PreviewToolbar
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          enableInlineEdit={inlineEditMode}
          show={showToolbar}
          showPageBreaks={showPageBreaks}
          onZoomChange={handleZoomChange}
          onPageChange={handlePageChange}
          onPageBreakToggle={handlePageBreakToggle}
          onInlineEditToggle={handleInlineEditToggle}
          cvData={cvData}
          onFinalize={onFinalize}
          onDownload={onDownload}
          onToggleFavorite={onToggleFavorite}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onDelete={onDelete}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          enableInlineEdit={inlineEditMode}
          show={showToolbar}
          showPageBreaks={showPageBreaks}
          onZoomChange={handleZoomChange}
          onPageChange={handlePageChange}
          onPageBreakToggle={handlePageBreakToggle}
          onInlineEditToggle={handleInlineEditToggle}
          cvData={cvData}
          onFinalize={onFinalize}
          onDownload={onDownload}
          onToggleFavorite={onToggleFavorite}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onDelete={onDelete}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
          zoomLevel={zoomLevel}
          currentPage={currentPage}
          totalPages={totalPages}
          enableInlineEdit={inlineEditMode}
          show={showToolbar}
          showPageBreaks={showPageBreaks}
          onZoomChange={handleZoomChange}
          onPageChange={handlePageChange}
          onPageBreakToggle={handlePageBreakToggle}
          onInlineEditToggle={handleInlineEditToggle}
          cvData={cvData}
          onFinalize={onFinalize}
          onDownload={onDownload}
          onToggleFavorite={onToggleFavorite}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onDelete={onDelete}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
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
      <PreviewToolbar
        zoomLevel={zoomLevel}
        currentPage={currentPage}
        totalPages={totalPages}
        enableInlineEdit={inlineEditMode}
        show={showToolbar}
        showPageBreaks={showPageBreaks}
        onZoomChange={handleZoomChange}
        onPageChange={handlePageChange}
        onPageBreakToggle={handlePageBreakToggle}
        onInlineEditToggle={handleInlineEditToggle}
        cvData={cvData}
        onFinalize={onFinalize}
        onDownload={onDownload}
        onToggleFavorite={onToggleFavorite}
        onDuplicate={onDuplicate}
        onArchive={onArchive}
        onDelete={onDelete}
        isFinalizing={isFinalizing}
        isPerformingAction={isPerformingAction}
      />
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
