"use client";

import React, { useState, useEffect } from "react";
import { Box, Typography } from "@mui/material";
import { registerHandlebarsHelpers } from "@/lib/handlebars-helpers";
import { CVPreviewActionBar } from "./CVPreviewActionBar";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate } from "./types/cv.types";

let Handlebars: typeof import("handlebars") | null = null;

export interface CVPreviewProps {
  cvData: CvWithTemplate | null;
  isLoading: boolean;
  error: Error | null;
  onFinalize?: () => Promise<void>;
  onDownload?: () => Promise<void>;
  onToggleFavorite?: () => Promise<void>;
  onDuplicate?: () => Promise<void>;
  onArchive?: () => Promise<void>;
  onDelete?: () => Promise<void>;
  isFinalizing?: boolean;
  isPerformingAction?: boolean;
  onRetry?: () => void;
}

const CVPreview: React.FC<CVPreviewProps> = ({
  cvData,
  isLoading,
  error,
  onFinalize = async () => {},
  onDownload = async () => {},
  onToggleFavorite = async () => {},
  onDuplicate = async () => {},
  onArchive = async () => {},
  onDelete = async () => {},
  isFinalizing = false,
  isPerformingAction = false,
  onRetry,
}) => {
  const [renderedHtml, setRenderedHtml] = useState<string>("");

  useEffect(() => {
    const loadHandlebars = async () => {
      const handlebarsModule = await import("handlebars");
      Handlebars = handlebarsModule.default;
      await registerHandlebarsHelpers(Handlebars);
    };

    loadHandlebars();
  }, []);

  useEffect(() => {
    if (Handlebars && cvData?.template && cvData?.preview_content) {
      const compiledTemplate = Handlebars.compile(
        cvData.template.html_structure
      );
      const html = compiledTemplate(cvData.preview_content);
      setRenderedHtml(html);
    }
  }, [cvData]);

  if (!cvData) {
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

  return (
    <CvSwrWrapper
      isLoading={isLoading}
      error={error}
      cvData={cvData}
      onRetry={onRetry || (() => {})}
    >
      {renderCvPreview()}
    </CvSwrWrapper>
  );

  function renderCvPreview() {
    if (!cvData || !cvData.template) {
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
        <CVPreviewActionBar
          cvData={cvData}
          onFinalize={onFinalize}
          onDownload={onDownload}
          onToggleFavorite={onToggleFavorite}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onDelete={onDelete}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
        />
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
  }
};

export default CVPreview;
