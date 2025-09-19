"use client";

import React from "react";
import { Box, Typography, Paper, Alert } from "@mui/material";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { TemplatePreviewProvider } from "@/store/templatePreview/TemplatePreviewProvider";
import TemplatePreview from "@/components/features/editor/TemplatePreview";

/**
 * CVTemplatesView - The orchestrator component for template preview
 *
 * This view is responsible for:
 * - Reading the activeTemplateId from the template editor store
 * - Providing the TemplatePreviewProvider context
 * - Rendering the live template preview
 * - Handling empty states when no template is selected
 *
 * The actual template selection happens in the Templates panel,
 * this view only focuses on displaying the preview.
 */
const CVTemplatesView: React.FC = () => {
  // Get the active template ID from the template editor store
  // Get the active template ID from the template editor store
  const { activeDocument } = useActiveDocumentStore();
  const activeTemplateId =
    activeDocument?.type === "template" ? activeDocument.id : null;

  // Debug template switching
  // React.useEffect(() => {
  //   console.log("[CVTemplatesView] activeTemplateId changed:", {
  //     newId: activeTemplateId,
  //     timestamp: new Date().toISOString(),
  //     stackTrace: new Error('Template ID change').stack?.split('\n').slice(1, 4).join('\n')
  //   });
  // }, [activeTemplateId]);

  return (
    <Paper
      elevation={0}
      sx={{ p: 2, height: "100%", display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" component="h2" gutterBottom>
          Template Preview
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {activeTemplateId
            ? "Live preview of the selected template. Changes made in the Template Editor will be reflected here in real-time."
            : "Select a template from the Templates panel to see a live preview here."}
        </Typography>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0 }}>
        {activeTemplateId ? (
          // Wrap the template preview with the provider for scoped state
          <TemplatePreviewProvider
            config={{
              storeId: `template-preview-${activeTemplateId}`,
              initialZoom: 1,
              initialShowToolbar: true,
            }}
          >
            <TemplatePreview templateId={activeTemplateId} showLoading={true} />
          </TemplatePreviewProvider>
        ) : (
          // Empty state when no template is selected
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              gap: 3,
            }}
          >
            <Box
              sx={{
                width: 120,
                height: 120,
                borderRadius: 2,
                backgroundColor: "grey.100",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography variant="h4" color="text.disabled">
                📄
              </Typography>
            </Box>

            <Box textAlign="center" maxWidth={400}>
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Template Selected
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Open the Templates panel and select a template to edit. The live
                preview will appear here, updating in real-time as you make
                changes.
              </Typography>
            </Box>

            <Alert severity="info" sx={{ maxWidth: 500 }}>
              <Typography variant="body2">
                <strong>Getting Started:</strong> Click the Templates icon in
                the panel strip to browse available templates, then click
                &quot;Edit&quot; on any template to start editing.
              </Typography>
            </Alert>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default CVTemplatesView;
