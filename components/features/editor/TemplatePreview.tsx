"use client";

import React, { useMemo, useCallback } from "react";
import { Box, Alert, CircularProgress, Typography } from "@mui/material";
import {
  Template,
  IStyleVariables,
  DEFAULT_STYLE_VARIABLES,
} from "@/types/style.types";
import LivePreview, { LivePreviewProps } from "./LivePreview";
import { useTemplateEditorData } from "@/hooks/useTemplateEditorData";
import { useTemplatePreviewStore } from "@/store/templatePreview/TemplatePreviewProvider";
import {
  selectZoom,
  selectShowToolbar,
} from "@/store/templatePreview/selectors";

/**
 * FUTURE IMPROVEMENTS FOR TEMPLATE PREVIEW RENDERING:
 *
 * 1. Implement actual template rendering pipeline:
 *    - Parse HTML template and inject live style variables
 *    - Use CSS-in-JS or styled-components for dynamic styling
 *    - Create template-specific placeholder data generators
 *
 * 2. Add interactive preview features:
 *    - Click-to-edit inline text elements
 *    - Hover effects for editable regions
 *    - Zoom controls and responsive preview modes
 *
 * 3. Performance optimizations:
 *    - Debounce style updates to prevent excessive re-renders
 *    - Use React.memo for heavy rendering components
 *    - Implement virtual scrolling for multi-page templates
 *
 * 4. Error handling improvements:
 *    - Template compilation error boundary
 *    - Fallback to safe rendering mode on CSS errors
 *    - User-friendly error messages with recovery options
 */

/**
 * Props for the TemplatePreview component
 *
 * NOTE: This component is now designed to work with the template editor system.
 * It automatically fetches the active template from the templateEditorStore and
 * displays live updates as the user edits styles.
 *
 * TODO: Future improvements could include:
 * - Enhanced placeholder data generation
 * - Better error handling and retry mechanisms
 * - Performance optimizations for large templates
 * - Support for template variants/themes
 */
export interface TemplatePreviewProps
  extends Omit<
    LivePreviewProps,
    | "content"
    | "isTemplate"
    | "styles"
    | "onStyleChange"
    | "zoomLevel"
    | "currentPage"
    | "showPageBreaks"
    | "inlineEditMode"
    | "showToolbar"
    | "setTotalPages"
    | "setError"
  > {
  /** Optional template ID to override the active template from store */
  templateId?: string | null;
  /** Custom placeholder data to use instead of defaults */
  customPlaceholderData?: Record<string, unknown>;
  /** Whether to show loading states */
  showLoading?: boolean;
}

/**
 * TemplatePreview component - displays live preview of template with editor integration
 *
 * This component integrates with the template editor system to provide:
 * - Live preview updates as styles are modified
 * - Automatic template data fetching and synchronization
 * - Zoom and toolbar controls via the preview store
 * - Loading and error states
 */
export const TemplatePreview: React.FC<TemplatePreviewProps> = ({
  templateId,
  customPlaceholderData,
  showLoading = true,
  ...otherProps
}) => {
  // Debug template changes
  // React.useEffect(() => {
  //   console.log("[TemplatePreview] templateId changed:", templateId);
  // }, [templateId]);

  // Get template data from the editor store/SWR
  const { template, templateLoading, error, updateTemplateStyles } =
    useTemplateEditorData(templateId || null);

  // React.useEffect(() => {
  //   console.log("[TemplatePreview] template data changed:", {
  //     templateId: template?.id,
  //     templateName: template?.name,
  //     loading: templateLoading,
  //     error: error
  //   });
  // }, [template, templateLoading, error]);

  // Get UI state from the template preview store using optimized selectors
  const zoom = useTemplatePreviewStore(selectZoom);
  const showToolbar = useTemplatePreviewStore(selectShowToolbar);

  // Placeholders for props now required by LivePreview that are not relevant to templates
  const setTotalPages = useCallback(() => {}, []);
  const setError = useCallback(() => {}, []);

  // Determine the current styles to use
  const currentStyles = useMemo((): IStyleVariables => {
    if (template?.style_variables) {
      return template.style_variables;
    }
    return DEFAULT_STYLE_VARIABLES;
  }, [template?.style_variables]);

  // Handle style changes from the preview (if inline editing is enabled)
  const handleStyleChange = React.useCallback(
    (newStyles: Partial<IStyleVariables>) => {
      // Update the template in the editor store
      updateTemplateStyles(newStyles);
    },
    [updateTemplateStyles]
  );

  // Handle content changes (for future inline editing features)
  const handleContentChange = React.useCallback(
    (changes: Record<string, unknown>) => {
      // TODO: Implement template content editing if needed
      // console.log("Template content changes (not yet implemented):", changes);
    },
    []
  );

  // Loading state
  if (templateLoading && showLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 400,
          gap: 2,
        }}
      >
        <CircularProgress size={48} />
        <Typography variant="body2" color="text.secondary">
          Loading template preview...
        </Typography>
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load template preview: {error}
        </Alert>
      </Box>
    );
  }

  // No template selected state
  if (!template) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 400,
          gap: 2,
        }}
      >
        <Typography variant="h6" color="text.secondary">
          No Template Selected
        </Typography>
        <Typography variant="body2" color="text.secondary" textAlign="center">
          Select a template from the Templates panel to see a live preview.
        </Typography>
      </Box>
    );
  }

  // TODO: PLACEHOLDER RENDERING LOGIC
  // Currently passing the template object as content, but future implementation should:
  // 1. Use template.html_template as the base HTML structure
  // 2. Generate appropriate placeholder content based on template type/category
  // 3. Apply template.base_css as foundational styles
  // 4. Merge template.style_variables with current style overrides
  // 5. Create a proper rendering pipeline that supports live updates

  // Render the live preview
  return (
    <LivePreview
      content={template}
      styles={currentStyles}
      isTemplate={true}
      onContentChange={handleContentChange}
      onStyleChange={handleStyleChange}
      placeholderData={customPlaceholderData}
      // Pass down the state from the template preview store
      zoomLevel={zoom}
      showToolbar={showToolbar}
      // Provide sensible defaults for props not used by templates
      currentPage={1}
      showPageBreaks={false}
      inlineEditMode={false}
      setTotalPages={setTotalPages}
      setError={setError}
      {...otherProps}
    />
  );
};

export default TemplatePreview;
