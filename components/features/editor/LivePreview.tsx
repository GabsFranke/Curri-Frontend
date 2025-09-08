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
  /** Custom placeholder data for template previews */
  placeholderData?: Record<string, unknown>;
  /** Additional CSS to inject */
  additionalCSS?: string;
  /** CV Data for actions */
  cvData?: CvWithTemplate;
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
  placeholderData,
  additionalCSS = "",
  cvData,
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
        placeholderData={placeholderData}
        additionalCSS={additionalCSS}
        cvData={cvData}
        onSave={onSave}
      />
    </Box>
  );
};

export default LivePreview;
