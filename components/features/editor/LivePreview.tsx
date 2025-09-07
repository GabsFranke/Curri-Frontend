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
        enableInlineEdit={enableInlineEdit}
        showToolbar={showToolbar}
        placeholderData={placeholderData}
        additionalCSS={additionalCSS}
        cvData={cvData}
        onFinalize={onFinalize}
        onDownload={onDownload}
        onToggleFavorite={onToggleFavorite}
        onDuplicate={onDuplicate}
        onArchive={onArchive}
        onDelete={onDelete}
        isFinalizing={isFinalizing}
        isPerformingAction={isPerformingAction}
        onSave={onSave}
      />
    </Box>
  );
};

export default LivePreview;
