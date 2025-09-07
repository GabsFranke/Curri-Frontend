"use client";

import React from "react";
import { Box, Alert, CircularProgress } from "@mui/material";
import CVEditorPanel from "./CVEditorPanel";
import { useCvViewStore } from "@/store/cvViewStore";
import { useCvEditorData } from "@/hooks/useCvEditorData";

/**
 * Wrapper component for CVEditorPanel that provides all necessary data and handlers.
 * It acts as a container component, separating data logic from presentation.
 */
const CVEditorPanelWrapper: React.FC = () => {
  const { focusedCvId } = useCvViewStore();

  // The useCvEditorData hook now manages all the complex state and logic.
  const {
    cv,
    templates,
    cvLoading,
    saving,
    error,
    isDirty,
    lastSaved,
    save,
    handleCVChange,
    sectionVisibility,
    effectiveStyles,
    canUndo,
    canRedo,
    undo,
    redo,
    resetToDefaults,
    switchTemplate,
  } = useCvEditorData();

  // Loading state
  if (cvLoading) {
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

  // CV data is still loading
  if (!cv) {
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

  return (
    <CVEditorPanel
      cv={cv}
      availableTemplates={templates}
      sectionVisibility={sectionVisibility}
      effectiveStyles={effectiveStyles}
      isDirty={isDirty}
      isSaving={saving}
      lastSaved={lastSaved}
      error={error}
      canUndo={canUndo}
      canRedo={canRedo}
      onStyleChange={(styles) => handleCVChange({ style_overrides: styles })}
      onSectionVisibilityChange={(visibility) =>
        handleCVChange({ section_visibility: visibility })
      }
      onSwitchTemplate={switchTemplate}
      onResetToDefaults={resetToDefaults}
      onSave={save}
      onUndo={undo}
      onRedo={redo}
    />
  );
};

export default CVEditorPanelWrapper;
