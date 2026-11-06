"use client";

import React from "react";
import { Box } from "@mui/material";
import { StyleVariables, Template } from "@/types/style.types";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { ElementClickCallback, PhotoClickCallback } from "@/hooks/useIframeBridge";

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
  /** Callback when content changes through inline editing */
  onContentChange?: (content: Partial<PreviewContent>) => void;
  /** Callback when styles change */
  onStyleChange?: (styles: Partial<StyleVariables>) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Error state */
  error?: Error | null;
  /** Additional CSS to inject */
  additionalCSS?: string;
  /** Template preview only: the image the browser already has of the page, shown on the sheet while it loads */
  placeholderSrc?: string | null;
  /** CV Data for actions, passed down to containers */
  cvData?: CvWithTemplate;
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
  /** A click on the photo spot of the CV page. */
  onPhotoClick?: PhotoClickCallback;
  onEditSave?: (elementId: string, content: string, unchanged?: boolean) => void;
  onEditCancel?: (elementId: string) => void;
}

/**
 * Generic LivePreview component for rendering CV and Template content
 */
export const LivePreview: React.FC<LivePreviewProps> = (props) => {
  const {
    previewType,
    placeholderSrc,
    styleRevision,
    onElementHover,
    onElementLeave,
    onElementDoubleClick,
    onElementClick,
    onPhotoClick,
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
          styleRevision={styleRevision}
          onElementHover={onElementHover}
          onElementLeave={onElementLeave}
          onElementDoubleClick={onElementDoubleClick}
          onElementClick={onElementClick}
          onPhotoClick={onPhotoClick}
          onEditSave={onEditSave}
          onEditCancel={onEditCancel}
        />
      ) : (
        <TemplatePreviewContainer {...rest} styleRevision={styleRevision} placeholderSrc={placeholderSrc} />
      )}
    </Box>
  );
};

export default LivePreview;
