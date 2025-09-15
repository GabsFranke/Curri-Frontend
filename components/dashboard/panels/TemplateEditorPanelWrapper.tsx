/**
 * Template Editor Panel Wrapper - Container Component
 *
 * This wrapper component handles data fetching, loading states, and error handling
 * for the TemplateEditorPanel. It follows the same pattern as CVEditorPanelWrapper
 * to maintain consistency in the codebase.
 */

"use client";

import React from "react";
import {
  Box,
  Alert,
  CircularProgress,
  Button,
  Typography,
} from "@mui/material";
import TemplateEditorPanel from "./panels/TemplateEditorPanel";
import { useTemplateEditor } from "@/store/templateEditorStore";
import { useTemplateEditorData } from "@/hooks/useTemplateEditorData";
import { useTemplateStyles } from "@/hooks/useTemplates";

/**
 * Props for the wrapper component
 */
interface TemplateEditorPanelWrapperProps {
  /** Optional template ID to override the active template from store */
  templateId?: string | null;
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
  // Get active template ID from store if not provided via props
  const { activeTemplateId } = useTemplateEditor();
  const resolvedTemplateId = templateId || activeTemplateId;

  // Get template editor data and actions
  const {
    template,
    templateLoading,
    saving,
    error,
    isDirty,
    lastSaved,
    canUndo,
    canRedo,
    updateTemplateStyles,
    updateTemplateMeta,
    save,
    undo,
    redo,
    resetTemplate,
    clearError,
  } = useTemplateEditorData(resolvedTemplateId);

  // Get all available styles
  const { styles } = useTemplateStyles();

  // Loading state
  if (templateLoading) {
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
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={clearError}>
              Retry
            </Button>
          }
        >
          Failed to load template: {error}
        </Alert>
      </Box>
    );
  }

  // No template selected state
  if (!resolvedTemplateId) {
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
            available templates, and click &quot;Edit&quot; on any template to
            start customizing it here.
          </Typography>
        </Alert>
      </Box>
    );
  }

  // Template data is still loading from SWR
  if (!template) {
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
      template={template}
      styles={styles}
      isDirty={isDirty}
      isSaving={saving}
      lastSaved={lastSaved}
      error={error}
      canUndo={canUndo}
      canRedo={canRedo}
      onUpdateStyles={updateTemplateStyles}
      onUpdateMeta={updateTemplateMeta}
      onUndo={undo}
      onRedo={redo}
      onSave={save}
      onReset={resetTemplate}
    />
  );
};

export default TemplateEditorPanelWrapper;
