"use client";

import React from "react";
import { Box } from "@mui/material";
import { IStyleVariables, Template } from "@/types/style.types";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import { PreviewContainer } from "./preview";

/**
 * Content types that can be rendered in the preview
 */
export type PreviewContent = CvWithTemplate | Template;

/**
 * Props for the LivePreview component
 */
import { ZoomLevel } from "@/store/cvPreview/types";

export interface LivePreviewProps {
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

  // New props to pass down to PreviewContainer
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

/**
 * Generic LivePreview component for rendering CV and Template content
 */
export const LivePreview: React.FC<LivePreviewProps> = ({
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
  // Destructure new optional props
  totalPages,
  isFinalizing,
  isPerformingAction,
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
}) => {
  return (
    <Box sx={{ height: "100%" }}>
      {/* Delegate rendering to the new PreviewContainer */}
      <PreviewContainer
        content={content}
        styles={styles}
        styleRevision={styleRevision}
        isTemplate={isTemplate}
        onContentChange={onContentChange}
        onStyleChange={onStyleChange}
        isLoading={isLoading}
        error={error}
        placeholderData={placeholderData}
        additionalCSS={additionalCSS}
        cvData={cvData}
        onSave={onSave}
        // Pass new props down
        zoomLevel={zoomLevel}
        currentPage={currentPage}
        showPageBreaks={showPageBreaks}
        inlineEditMode={inlineEditMode}
        showToolbar={showToolbar}
        setTotalPages={setTotalPages}
        setError={setError}
        // Pass optional props down
        totalPages={totalPages}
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
    </Box>
  );
};

export default LivePreview;
