"use client";

import React, { useState, useEffect } from "react";
import { Box, CircularProgress, Alert, Typography } from "@mui/material";
import { useCvStore } from "@/store/cv-editor-store";
import Handlebars from "handlebars";
import { registerHandlebarsHelpers } from "@/lib/handlebars-helpers";
import { CVPreviewActionBar } from "./CVPreviewActionBar";
import { useApiClient } from "@/hooks/useApiClient";

registerHandlebarsHelpers();

interface CVPreviewProps {
  cvId: string | null;
}

const CVPreview: React.FC<CVPreviewProps> = ({ cvId }) => {
  const {
    cvContent,
    cvMetadata,
    template,
    isLoading,
    error,
    setCvId,
    setCvData,
    setLoading,
    setError,
  } = useCvStore();
  const { fetchCvWithTemplate } = useApiClient();
  const [renderedHtml, setRenderedHtml] = useState<string>("");

  useEffect(() => {
    const loadCvData = async () => {
      if (cvId) {
        setLoading(true);
        try {
          const data = await fetchCvWithTemplate(cvId);
          setCvData(data.data);
        } catch {
          setError("Failed to fetch CV data.");
        } finally {
          setLoading(false);
        }
      }
    };

    if (cvId) {
      setCvId(cvId);
      loadCvData();
    }
  }, [cvId, setCvId, fetchCvWithTemplate, setCvData, setLoading, setError]);

  useEffect(() => {
    if (template && cvContent) {
      const compiledTemplate = Handlebars.compile(template.html_structure);
      const html = compiledTemplate(cvContent);
      setRenderedHtml(html);
    }
  }, [cvContent, template]);

  if (!cvId) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          textAlign: "center",
          border: "2px dashed",
          borderColor: "divider",
          backgroundColor: "grey.50",
        }}
      >
        <Box
          sx={{
            width: 80,
            height: 100,
            border: "2px solid",
            borderColor: "divider",
            borderRadius: 2,
            mb: 3,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: "background.paper",
          }}
        >
          <Typography variant="h4" color="text.disabled">
            📄
          </Typography>
        </Box>
        <Typography
          variant="h5"
          color="text.secondary"
          sx={{ mb: 1, fontWeight: 600 }}
        >
          Select a CV to Preview
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ maxWidth: 300 }}
        >
          Choose a CV from the sidebar to see a detailed preview of how it will
          look when exported.
        </Typography>
      </Box>
    );
  }

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!cvMetadata || !template) {
    return null;
  }

  const iframeContent = `
    <html>
      <head>
        <style>${template.css_styles}</style>
      </head>
      <body>
        ${renderedHtml}
      </body>
    </html>
  `;

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        border: "1px solid",
        borderColor: "divider",
        backgroundColor: "background.paper",
      }}
    >
      <CVPreviewActionBar />
      <iframe
        srcDoc={iframeContent}
        title="CV Preview"
        style={{
          width: "100%",
          height: "100%",
          border: "none",
          borderRadius: "inherit",
          backgroundColor: "white",
          padding: "20px 12px",
        }}
      />
    </Box>
  );
};

export default CVPreview;
