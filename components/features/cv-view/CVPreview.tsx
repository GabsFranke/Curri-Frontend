"use client";

import React, { useState, useEffect } from "react";
import { useApiClient } from "@/hooks/useApiClient";
import { CvWithTemplate } from "./types/cv.types";
import { Box, CircularProgress, Alert, Paper, Typography } from "@mui/material";
import Handlebars from "handlebars";
import { registerHandlebarsHelpers } from "@/lib/handlebars-helpers";

registerHandlebarsHelpers();
console.log("registerHandlebarsHelpers");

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
      <Paper
        elevation={0}
        sx={{ p: 3, mt: 2, textAlign: "center", border: "1px dashed grey" }}
      >
        <Typography color="text.secondary">
          Select a CV from the table above to see a preview.
        </Typography>
      </Paper>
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
    <Paper elevation={2} sx={{ mt: 2, height: "800px", overflow: "hidden" }}>
      <iframe
        srcDoc={iframeContent}
        title="CV Preview"
        style={{ width: "100%", height: "100%", border: "none" }}
      />
    </Paper>
  );
};

export default CVPreview;
