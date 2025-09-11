"use client";

import React from "react";
import { Box } from "@mui/material";
import { IStyleVariables, Template } from "@/types/style.types";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";

/**
 * Content types that can be rendered in the preview
 */
export type PreviewContent = CvWithTemplate | Template;

/**
 * Props for the LivePreview component
 */
import CVPreviewContainer from "../cv-view/CVPreviewContainer";
import TemplatePreviewContainer from "./preview/TemplatePreviewContainer";

export interface LivePreviewProps {
  /** Content to render (CV or Template) */
  content: PreviewContent | null;
  /** Style variables to apply */
  styles: IStyleVariables;
  /** Determines which preview container to render */
  previewType: "cv" | "template";
  /** Style revision for reactivity tracking */
  styleRevision?: number;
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
  onSave?: () => Promise<void>;
  /** CV Data for actions, passed down to containers */
  cvData?: CvWithTemplate;
  /** Whether the CV has unsaved changes in the store */
  isDirty?: boolean;
}

/**
 * Generic LivePreview component for rendering CV and Template content
 */
export const LivePreview: React.FC<LivePreviewProps> = (props) => {
  const { previewType, isDirty, ...rest } = props;

  return (
    <Box sx={{ height: "100%", bgcolor: "background.alternate" }}>
      {previewType === "cv" ? (
        <CVPreviewContainer {...rest} isDirty={isDirty} />
      ) : (
        <TemplatePreviewContainer {...rest} />
      )}
    </Box>
  );
};

export default LivePreview;
