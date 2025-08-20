"use client";

import React, { useState, useEffect } from "react";
import { Box, Typography } from "@mui/material";
import { useCvData } from "@/hooks/useCvData";
import { useTaskContext } from "@/hooks/useTaskContext";
import { useChatSessionStore } from "@/store/chatSessionStore";
import Handlebars from "handlebars";
import { registerHandlebarsHelpers } from "@/lib/handlebars-helpers";
import { CVPreviewActionBar } from "./CVPreviewActionBar";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";

registerHandlebarsHelpers();

interface CVPreviewProps {
  cvId?: string | null;
  sessionId?: string;
}

const CVPreview: React.FC<CVPreviewProps> = ({ cvId: propCvId, sessionId }) => {
  const { focusedSessionId } = useChatSessionStore();
  const effectiveSessionId = sessionId || focusedSessionId;
  
  // Get task context from session data
  const { taskContext, isLoading: isContextLoading } = useTaskContext(effectiveSessionId);
  
  // Use CV ID from props or derive from task context
  const cvId = propCvId || taskContext.cvId;
  
  // Fetch CV data using SWR
  const { cvData, isLoading: isCvLoading, error } = useCvData(cvId);
  
  const [renderedHtml, setRenderedHtml] = useState<string>("");

  // Combine loading states
  const isLoading = isContextLoading || isCvLoading;

  useEffect(() => {
    if (cvData?.template && cvData?.preview_content) {
      const compiledTemplate = Handlebars.compile(cvData.template.html_structure);
      const html = compiledTemplate(cvData.preview_content);
      setRenderedHtml(html);
    }
  }, [cvData]);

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

  return (
    <CvSwrWrapper
      isLoading={isLoading}
      error={error}
      cvData={cvData}
      onRetry={() => {
        // Trigger revalidation of both context and CV data
        // The hooks will handle their own revalidation
      }}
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
        <CVPreviewActionBar cvData={cvData} />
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
