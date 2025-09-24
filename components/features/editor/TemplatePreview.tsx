"use client";

import React, { useMemo, useEffect } from "react";
import { Box, Alert, CircularProgress, Typography } from "@mui/material";
import { StyleVariables, DEFAULT_STYLE_VARIABLES } from "@/types/style.types";
import LivePreview, { LivePreviewProps } from "./LivePreview";
import { useEditingData } from "@/hooks/useEditingData";
import { useTemplateData } from "@/hooks/useTemplateData";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { DocumentData } from "@/store/documentEditingStore/types";
import { Template } from "@/types/style.types";
import TemplatePreviewToolbar from "./preview/TemplatePreviewToolbar";

/**
 * Props for the TemplatePreview component
 *
 * NOTE: This component is now designed to work with the template editor system.
 * It automatically fetches the active template from the templateEditorStore and
 * displays live updates as the user edits styles.
 *
 */
export interface TemplatePreviewProps
  extends Omit<
    LivePreviewProps,
    "content" | "previewType" | "styles" | "onStyleChange"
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
  const {
    template: templateData,
    isLoading: templateLoading,
    error: templateError,
    isDeleted,
  } = useTemplateData(templateId || null);

  const {
    document: template,
    error: editingError,
    updateDocument,
  } = useEditingData({
    documentId: templateId || null,
    documentType: "template",
  });

  const { initializeDocument, cleanupDocument } = useDocumentEditingStore();
  // Initialize the document in the editing store once it's fetched.
  useEffect(() => {
    if (templateId && templateData) {
      initializeDocument(
        templateId,
        templateData as unknown as DocumentData,
        "template"
      );
    }
    // On unmount, clean up from the store.
    return () => {
      if (templateId) {
        cleanupDocument(templateId);
      }
    };
  }, [templateId, templateData, initializeDocument, cleanupDocument]);

  const styleRevision = 0; // This is not available in the new hook yet
  const error = templateError || editingError;

  // Determine the current styles to use
  const currentStyles = useMemo((): StyleVariables => {
    const typedTemplate = template as Template;
    if (typedTemplate?.style_variables) {
      return typedTemplate.style_variables;
    }
    return DEFAULT_STYLE_VARIABLES;
  }, [template]);

  // Handle style changes from the preview (if inline editing is enabled)
  const handleStyleChange = React.useCallback(
    (newStyles: Partial<StyleVariables>) => {
      // Update the template in the editor store
      if (template) {
        updateDocument({
          style_variables: {
            ...((template as Template).style_variables || {}),
            ...newStyles,
          },
        });
      }
    },
    [template, updateDocument]
  );

  const handleContentChange = React.useCallback(
    (_changes: Record<string, unknown>) => {
      // TODO: Remove this fn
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

  // Template deleted state
  if (isDeleted || (templateId && !template && !templateLoading && !error)) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 400,
          gap: 2,
          p: 3,
        }}
      >
        <Typography variant="h6" color="text.secondary">
          Template Deleted
        </Typography>
        <Typography variant="body2" color="text.secondary" textAlign="center">
          The template you were viewing has been deleted.
        </Typography>
        <Alert severity="info" sx={{ mt: 2, maxWidth: 400 }}>
          <Typography variant="body2">
            Select another template from the Templates panel to continue
            editing.
          </Typography>
        </Alert>
      </Box>
    );
  }

  // Error state (only show for non-404 errors)
  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load template preview:{" "}
          {error instanceof Error ? error.message : error}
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

  return (
    <Box
      component="main"
      sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}
    >
      <TemplatePreviewToolbar />
      <LivePreview
        content={template as Template}
        styles={currentStyles}
        styleRevision={styleRevision}
        previewType="template"
        onContentChange={handleContentChange}
        onStyleChange={handleStyleChange}
        placeholderData={customPlaceholderData}
        {...otherProps}
      />
    </Box>
  );
};

export default TemplatePreview;
