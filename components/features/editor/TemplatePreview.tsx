"use client";

import React, { useMemo } from "react";
import {
  Template,
  IStyleVariables,
  DEFAULT_STYLE_VARIABLES,
} from "@/types/style.types";
import LivePreview, { LivePreviewProps } from "./LivePreview";

/**
 * Props for the TemplatePreview component
 */
export interface TemplatePreviewProps
  extends Omit<LivePreviewProps, "content" | "isTemplate" | "placeholderData"> {
  /** Template to preview */
  template: Template | null;
  /** Custom placeholder data to use instead of defaults */
  customPlaceholderData?: Record<string, unknown>;
}

/**
 * TemplatePreview component - a wrapper around LivePreview specifically for template previews
 */
export const TemplatePreview: React.FC<TemplatePreviewProps> = ({
  template,
  customPlaceholderData,
  styles,
  onContentChange,
  onStyleChange,
  ...otherProps
}) => {
  // Use template's style variables or fallback to defaults
  const templateStyles = useMemo((): IStyleVariables => {
    if (template?.style_variables) {
      return template.style_variables;
    }
    return styles || DEFAULT_STYLE_VARIABLES;
  }, [template, styles]);

  // Handle style changes for template editing
  const handleStyleChange = (newStyles: Partial<IStyleVariables>) => {
    if (onStyleChange) {
      onStyleChange(newStyles);
    }
  };

  // Handle content changes (for inline editing)
  const handleContentChange = (changes: Record<string, unknown>) => {
    if (onContentChange && template) {
      // For template preview, we might want to update the template's base content
      onContentChange({
        ...template,
        // Handle any content changes here
        preview_content: changes,
      });
    }
  };

  return (
    <LivePreview
      content={template}
      styles={templateStyles}
      isTemplate={true}
      onContentChange={handleContentChange}
      onStyleChange={handleStyleChange}
      placeholderData={customPlaceholderData}
      {...otherProps}
    />
  );
};

export default TemplatePreview;
