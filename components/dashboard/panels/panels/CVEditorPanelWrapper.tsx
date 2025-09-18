"use client";

import React from "react";
import { Box, Alert, CircularProgress } from "@mui/material";
import CVEditorPanel from "./CVEditorPanel";
import { useCvViewStore } from "@/store/cvViewStore";
import { useEditingData } from "@/hooks/useEditingData";
import { useTemplates } from "@/hooks/useTemplates";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { Template } from "@/types/style.types";
import { isCvWithTemplate } from "@/components/features/cv-view/types/cv.types";

/**
 * Wrapper component for CVEditorPanel that provides all necessary data and handlers.
 * It acts as a container component, separating data logic from presentation.
 */
const CVEditorPanelWrapper: React.FC = () => {
  const { focusedCvId } = useCvViewStore();

  // Use the new document hook for editing data
  const {
    document: cv,
    isSaving,
    isDirty,
    error,
    canUndo,
    canRedo,
    updateDocument,
    saveDocument,
    undo,
    redo,
    reset,
  } = useEditingData({
    documentId: focusedCvId,
  });

  // Fetch available templates for the template switching dialog
  const { templates, isLoading: templatesLoading } = useTemplates();

  // Loading state
  if (templatesLoading) {
    return (
      <Box
        p={2}
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight={200}
      >
        <CircularProgress />
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <Box p={2}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  // No CV selected - show disabled state
  if (!focusedCvId) {
    return (
      <Box
        p={3}
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        minHeight={400}
        sx={{
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
        }}
      >
        <Alert severity="info" sx={{ mb: 2 }}>
          No CV selected. Please select a CV to edit from the CV List panel.
        </Alert>
      </Box>
    );
  }

  // CV data is still loading or not available, but a CV is selected
  if (focusedCvId && !cv) {
    return (
      <Box
        p={2}
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight={200}
      >
        <CircularProgress />
      </Box>
    );
  }

  // No CV is loaded in the editor, and no CV is selected.
  if (!cv) {
    return (
      <Box
        p={3}
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        minHeight={400}
        sx={{
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
        }}
      >
        <Alert severity="info" sx={{ mb: 2 }}>
          No CV loaded in editor.
        </Alert>
      </Box>
    );
  }

  if (!isCvWithTemplate(cv)) {
    // Or some other fallback UI
    return (
      <Box p={2}>
        <Alert severity="error">CV data is not in the expected format.</Alert>
      </Box>
    );
  }

  const effectiveStyles = getEffectiveStyles(
    cv.template?.style_variables,
    cv.style_overrides
  );

  return (
    <CVEditorPanel
      cv={cv}
      availableTemplates={templates}
      sectionVisibility={cv.section_visibility || {}}
      effectiveStyles={effectiveStyles}
      isDirty={isDirty}
      isSaving={isSaving}
      error={error}
      canUndo={canUndo}
      canRedo={canRedo}
      onStyleChange={(styles) => updateDocument({ style_overrides: styles })}
      onSectionVisibilityChange={(visibility) =>
        updateDocument({ section_visibility: visibility })
      }
      onSwitchTemplate={(newTemplate: Template) => {
        updateDocument({
          template_id: newTemplate.id,
          // When switching a template, we want to apply its styles as overrides
          style_overrides: newTemplate.style_variables,
          // Also update the template object itself for the preview
          template: newTemplate,
        });
      }}
      onResetToDefaults={reset}
      onSave={saveDocument}
      onUndo={undo}
      onRedo={redo}
    />
  );
};

export default CVEditorPanelWrapper;
