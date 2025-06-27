"use client";

import React, { useState, useEffect } from "react";
import { useApiClient } from "@/hooks/useApiClient";
import { CvWithTemplate } from "./types/cv.types";
import { Box, CircularProgress, Alert, Typography } from "@mui/material";
import Handlebars from "handlebars";
import { registerHandlebarsHelpers } from "@/lib/handlebars-helpers";

registerHandlebarsHelpers();

interface CVPreviewProps {
  cvId: string | null;
}

const CVPreview: React.FC<CVPreviewProps> = ({ cvId }) => {
  const { fetchCvWithTemplate } = useApiClient();
  const [cvData, setCvData] = useState<CvWithTemplate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renderedHtml, setRenderedHtml] = useState<string>("");

  useEffect(() => {
    if (!cvId) {
      setCvData(null);
      setRenderedHtml("");
      return;
    }

    const loadCvData = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetchCvWithTemplate(cvId);
        const data = response.data as CvWithTemplate;
        setCvData(data);

        if (data.template && data.preview_content) {
          const template = Handlebars.compile(data.template.html_structure);
          const html = template(data.preview_content);
          setRenderedHtml(html);
        }
      } catch (err) {
        setError("Failed to fetch CV details. Please try again later.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadCvData();
  }, [cvId, fetchCvWithTemplate]);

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
          borderRadius: 1,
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
        <Typography variant="h5" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
          Select a CV to Preview
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 300 }}>
          Choose a CV from the sidebar to see a detailed preview of how it will look when exported.
        </Typography>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!cvData) {
    return null;
  }

  const iframeContent = `
    <html>
      <head>
        <style>${cvData.template.css_styles}</style>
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
