/**
 * Template Editor Panel Wrapper - Container Component
 *
 * This wrapper component handles data fetching, loading states, and error handling
 * for the TemplateEditorPanel. It follows the same pattern as CVEditorPanelWrapper
 * to maintain consistency in the codebase.
 */

"use client";

import React, { useEffect } from "react";
import { Box, Alert, CircularProgress, Typography } from "@mui/material";
import TemplateEditorPanel from "./panels/TemplateEditorPanel";
import { useEditingData } from "@/hooks/useEditingData";
import { useTemplateData } from "@/hooks/useTemplateData";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { DocumentData } from "@/store/documentEditingStore/types";
import { useTemplateStyles } from "@/hooks/useTemplates";
import { Template } from "@/types/style.types";

/**
 * Props for the wrapper component
 */
import { PanelComponentProps } from "./types/panel.types";

interface TemplateEditorPanelWrapperProps extends PanelComponentProps {
  /** Custom CSS class */
  className?: string;
}

/**
 * Container component that provides data and handles loading/error states
 * for the TemplateEditorPanel.
 */
const TemplateEditorPanelWrapper: React.FC<TemplateEditorPanelWrapperProps> = ({
  templateId,
  className,
}) => {
  // Fetch the template data using the dedicated SWR hook
  const {
    template: templateData,
    isLoading: isTemplateLoading,
    error: templateError,
  } = useTemplateData(templateId || null);

  // Get template editor data and actions from the new document hook
  const {
    document: template,
    isSaving,
    isDirty,
    error: editingError,
    canUndo,
    canRedo,
    updateDocument,
    saveDocument,
    undo,
    redo,
    reset,
  } = useEditingData({
    documentId: templateId || null,
  });

  const { initializeDocument, cleanupDocument } = useDocumentEditingStore();

  // Initialize the document in the editing store once it's fetched.
  useEffect(() => {
    if (templateData) {
      initializeDocument(templateId!, templateData as DocumentData, "template");
    }
    // Cleanup the document from the store on unmount
    return () => {
      if (templateId) {
        cleanupDocument(templateId);
      }
    };
  }, [templateId, templateData, initializeDocument, cleanupDocument]);

  // Get all available styles for the StyleSelect dropdown
  const { styles, isLoading: stylesLoading } = useTemplateStyles();

  const isLoading = isTemplateLoading || stylesLoading;
  const error = templateError || editingError;

  // Loading state
  if (isLoading) {
    return (
      <Box
        className={className}
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 300,
          gap: 2,
          p: 3,
        }}
      >
        <CircularProgress size={48} />
        <Typography variant="body2" color="text.secondary">
          Loading template...
        </Typography>
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <Box className={className} sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load template:{" "}
          {error instanceof Error ? error.message : error}
        </Alert>
      </Box>
    );
  }

  // No template selected state
  if (!templateId) {
    return (
      <Box
        className={className}
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 400,
          gap: 3,
          p: 3,
        }}
      >
        <Box
          sx={{
            width: 80,
            height: 80,
            borderRadius: 2,
            backgroundColor: "grey.100",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Typography variant="h4" color="text.disabled">
            ✏️
          </Typography>
        </Box>

        <Box textAlign="center" maxWidth={400}>
          <Typography variant="h6" color="text.secondary" gutterBottom>
            No Template Selected
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select a template from the Templates panel to start editing. The
            template editor provides tools to customize styles, metadata, and
            settings.
          </Typography>
        </Box>

        <Alert severity="info" sx={{ maxWidth: 500 }}>
          <Typography variant="body2">
            <strong>Getting Started:</strong> Open the Templates panel, browse
            available templates, and click &ldquo;Edit&rdquo; on any template to
            start customizing it here.
          </Typography>
        </Alert>
      </Box>
    );
  }

  // Template data is still loading from SWR or not available in store
  if (templateId && !template) {
    return (
      <Box
        className={className}
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 200,
          gap: 2,
          p: 3,
        }}
      >
        <CircularProgress size={32} />
        <Typography variant="body2" color="text.secondary">
          Loading template data...
        </Typography>
      </Box>
    );
  }

  // Render the main template editor panel
  return (
    <TemplateEditorPanel
      className={className}
      template={template as Template}
      styles={styles}
      isDirty={isDirty}
      isSaving={isSaving}
      lastSaved={null} // lastSaved is not part of the new hook yet
      error={error}
      canUndo={canUndo}
      canRedo={canRedo}
      onUpdateStyles={(styleUpdates) => {
        if (template) {
          updateDocument({
            style_variables: {
              ...(template as Template).style_variables,
              ...styleUpdates,
            },
          });
        }
      }}
      onUpdateMeta={(metaUpdates) => updateDocument(metaUpdates)}
      onUndo={undo}
      onRedo={redo}
      onSave={saveDocument}
      onReset={reset}
    />
  );
};

export default TemplateEditorPanelWrapper;
