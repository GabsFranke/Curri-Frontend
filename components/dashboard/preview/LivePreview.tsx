"use client";

import React from "react";
import { Box } from "@mui/material";
import { StyleVariables, Template } from "@/types/style.types";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { ElementClickCallback } from "@/hooks/useIframeBridge";

/**
 * Content types that can be rendered in the preview
 */
export type PreviewContent = CvWithTemplate | Template;

/**
 * Props for the LivePreview component
 */
import CVPreviewContainer from "./CVPreviewContainer";
import TemplatePreviewContainer from "../preview/TemplatePreviewContainer";

export interface LivePreviewProps {
  /** Content to render (CV or Template) */
  content: PreviewContent | null;
  /** Style variables to apply */
  styles: StyleVariables;
  /** Determines which preview container to render */
  previewType: "cv" | "template";
  /** Style revision for reactivity tracking */
  styleRevision?: number;
  /** Content revision for reactivity tracking */
  contentRevision?: number;
  /** Callback when content changes through inline editing */
  onContentChange?: (content: Partial<PreviewContent>) => void;
  /** Callback when styles change */
  onStyleChange?: (styles: Partial<StyleVariables>) => void;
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
  /** A click on an editable element (click-to-edit on the CV page). */
  onElementClick?: ElementClickCallback;
  onEditSave?: (elementId: string, content: string) => void;
  onEditCancel?: (elementId: string) => void;
}

/**
 * Generic LivePreview component for rendering CV and Template content
 */
export const LivePreview: React.FC<LivePreviewProps> = (props) => {
  const {
    previewType,
    isDirty,
    styleRevision,
    contentRevision,
    onElementHover,
    onElementLeave,
    onElementDoubleClick,
    onElementClick,
    onEditSave,
    onEditCancel,
    ...rest
  } = props;

  return (
    <Box
      component="main"
      sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}
    >
      {previewType === "cv" ? (
        <CVPreviewContainer
          {...rest}
          isDirty={isDirty}
          styleRevision={styleRevision}
          contentRevision={contentRevision}
          onElementHover={onElementHover}
          onElementLeave={onElementLeave}
          onElementDoubleClick={onElementDoubleClick}
          onElementClick={onElementClick}
          onEditSave={onEditSave}
          onEditCancel={onEditCancel}
        />
      ) : (
        <TemplatePreviewContainer {...rest} styleRevision={styleRevision} />
      )}
    </Box>
  );
};

export default LivePreview;
