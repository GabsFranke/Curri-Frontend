"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Box,
  Typography,
  Paper,
  Chip,
  useTheme,
  CircularProgress,
  Alert,
  Button,
} from "@mui/material";
import { TemplatePreviewProvider } from "@/store/templatePreview/TemplatePreviewProvider";
import TemplatePreview from "@/components/dashboard/templates/TemplatePreview";
import useTemplateData from "@/hooks/useTemplateData";
import { useTemplateStyles } from "@/hooks/useTemplates";
import { useTemplateViewStore } from "@/store/templateViewStore";

/**
 * CVTemplatesView - The orchestrator component for template preview
 *
 * This view is responsible for:
 * - Reading the template ID from the URL parameter
 * - Providing the TemplatePreviewProvider context
 * - Rendering the live template preview
 * - Handling empty states when no template is selected
 *
 * The actual template selection happens in the Templates panel,
 * this view only focuses on displaying the preview.
 */
const CVTemplatesView: React.FC = () => {
  const theme = useTheme();
  const params = useParams();
  const router = useRouter();
  const [urlTemplateId, setUrlTemplateId] = useState<string | null>(null);

  // Extract template ID from URL parameters
  useEffect(() => {
    const templateId = params.id as string;
    if (templateId) {
      setUrlTemplateId(templateId);
    }
  }, [params.id]);

  // Use URL template ID as the primary source
  const templateId = urlTemplateId;

  // Only fetch template data if we're not in the process of deleting a template
  const { isDeletingTemplate } = useTemplateViewStore();
  const shouldFetchTemplate = templateId && !isDeletingTemplate;
  const { template, isLoading, error } = useTemplateData(
    shouldFetchTemplate ? templateId : null
  );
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

      {isLoading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "50vh",
          }}
        >
          <CircularProgress />
          <Typography variant="body1" sx={{ ml: 2 }}>
            Loading template...
          </Typography>
        </Box>
      ) : error ? (
        // Error state when template fails to load (e.g., deleted template)
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            gap: 3,
            p: 3,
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
              ❌
            </Typography>
          </Box>

          <Box textAlign="center" maxWidth={400}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              Template Not Found
            </Typography>
            <Typography variant="body2" color="text.secondary">
              The template you&apos;re looking for doesn&apos;t exist or may
              have been deleted.
            </Typography>
          </Box>

          <Alert severity="warning" sx={{ maxWidth: 500 }}>
            <Typography variant="body2">
              <strong>Template ID:</strong> {templateId}
            </Typography>
          </Alert>

          <Button
            variant="contained"
            onClick={() => router.push("/dashboard/cv-templates")}
            sx={{ mt: 2 }}
          >
            Back to Templates
          </Button>
        </Box>
      ) : templateId ? (
        // Wrap the template preview with the provider for scoped state
        <TemplatePreviewProvider
          config={{
            storeId: `template-preview-${templateId}`,
            initialZoom: 1,
            initialShowToolbar: true,
          }}
        >
          <TemplatePreview templateId={templateId} showLoading={true} />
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
