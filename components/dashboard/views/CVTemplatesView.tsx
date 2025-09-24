"use client";

import React from "react";
import { Box, Typography, Paper, Alert, Chip, useTheme } from "@mui/material";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { TemplatePreviewProvider } from "@/store/templatePreview/TemplatePreviewProvider";
import TemplatePreview from "@/components/features/editor/TemplatePreview";
import useTemplateData from "@/hooks/useTemplateData";
import { useTemplateStyles } from "@/hooks/useTemplates";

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
  const theme = useTheme();
  const { activeDocument } = useActiveDocumentStore();
  const activeTemplateId =
    activeDocument?.type === "template" ? activeDocument.id : null;

  const { template } = useTemplateData(activeDocument?.id || null);
  const { styles: allStyles } = useTemplateStyles();

  return (
    <Box
      component="main"
      sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}
    >
      {template && (
        <Paper
          elevation={0}
          sx={{
            p: 1,
            py: 1.25,
            borderBottom: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.paper,
            borderRadius: 0,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              {template.name}
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {template.is_public && (
                <Chip
                  label="Public"
                  size="small"
                  color="primary"
                  variant="outlined"
                />
              )}
              {allStyles &&
              template.styleIds &&
              template.styleIds.length > 0 ? (
                // Find the styles that match the template's styleIds
                allStyles
                  .filter((style) => template.styleIds?.includes(style.id))
                  .map((style) => (
                    <Chip
                      key={style.id}
                      label={style.name}
                      size="small"
                      variant="outlined"
                    />
                  ))
              ) : (
                // Fallback to showing count if we can't load individual styles
                <Chip
                  label={`${template.styleIds?.length || 0} styles`}
                  size="small"
                  variant="outlined"
                />
              )}
            </Box>
          </Box>
        </Paper>
      )}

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
              <strong>Getting Started:</strong> Click the Templates icon in the
              panel strip to browse available templates, then click
              &quot;Edit&quot; on any template to start editing.
            </Typography>
          </Alert>
        </Box>
      )}
    </Box>
  );
};

export default CVTemplatesView;
