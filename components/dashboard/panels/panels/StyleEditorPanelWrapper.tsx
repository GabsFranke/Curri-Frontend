"use client";

import React from "react";
import { Box, Alert, CircularProgress } from "@mui/material";
import StyleEditorPanel from "./StyleEditorPanel";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useEditingData } from "@/hooks/useEditingData";
import { useTemplates, useTemplateStyles } from "@/hooks/useTemplates";
import {
  CvWithTemplate,
  isCvWithTemplate,
} from "@/components/features/cv-view/types/cv.types";
import { Template } from "@/types/style.types";

const StyleEditorPanelWrapper: React.FC = () => {
  const { activeDocument } = useActiveDocumentStore();

  const documentId = activeDocument?.id ?? null;
  const documentType = activeDocument?.type ?? "cv";

  const editingData = useEditingData<CvWithTemplate | Template>({
    documentId,
    documentType,
  });

  // Conditionally fetch templates only when editing a CV
  const { templates, isLoading: templatesLoading } = useTemplates(
    {},
    documentType === "cv"
  );

  const { styles, isLoading: stylesLoading } = useTemplateStyles();

  if (!documentId) {
    return (
      <Box
        p={3}
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        minHeight={400}
      >
        <Alert severity="info">
          No CV or template selected. Please select an item to edit.
        </Alert>
      </Box>
    );
  }

  // Handle loading states
  if (templatesLoading || stylesLoading || !editingData.document) {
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

  // Handle error state
  if (editingData.error) {
    return (
      <Box p={2}>
        <Alert severity="error">{editingData.error}</Alert>
      </Box>
    );
  }

  const handleUpdateStyles = (
    styleUpdates: Partial<Template["style_variables"]>
  ) => {
    if (documentType === "cv") {
      editingData.updateDocument({ style_overrides: styleUpdates });
    } else if (editingData.document) {
      const currentVars = isCvWithTemplate(editingData.document)
        ? editingData.document.template?.style_variables
        : (editingData.document as Template).style_variables;

      editingData.updateDocument({
        style_variables: {
          typography: {
            ...currentVars?.typography,
            ...styleUpdates.typography,
          },
          colors: {
            ...currentVars?.colors,
            ...styleUpdates.colors,
          },
          layout: {
            ...currentVars?.layout,
            ...styleUpdates.layout,
          },
        },
      });
    }
  };

  if (!editingData.document) {
    return (
      <Box p={2}>
        <Alert severity="warning">
          The document is not in the expected format.
        </Alert>
      </Box>
    );
  }

  return (
    <StyleEditorPanel
      document={editingData.document}
      documentType={documentType}
      availableTemplates={templates}
      styles={styles}
      isDirty={editingData.isDirty}
      isSaving={editingData.isSaving}
      lastSaved={editingData.lastSaved}
      error={editingData.error as string}
      canUndo={editingData.canUndo}
      canRedo={editingData.canRedo}
      onUpdateStyles={handleUpdateStyles}
      onUpdateMeta={(metaUpdates) => editingData.updateDocument(metaUpdates)}
      onSectionVisibilityChange={(visibility) =>
        editingData.updateDocument({ section_visibility: visibility })
      }
      onSwitchTemplate={(newTemplate: Template) => {
        editingData.updateDocument({
          template_id: newTemplate.id,
          style_overrides: newTemplate.style_variables,
          template: newTemplate,
        });
      }}
      onUndo={editingData.undo}
      onRedo={editingData.redo}
      onSave={editingData.saveDocument}
      onReset={editingData.reset}
    />
  );
};

export default StyleEditorPanelWrapper;
