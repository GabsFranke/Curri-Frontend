"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { Description } from "@mui/icons-material";
import ErrorBoundary from "@/components/error-boundary";

interface MyCVsViewProps {
  cvId?: string;
}

const MyCVsView: React.FC<MyCVsViewProps> = ({ cvId }) => {
  
  return (
    <Box
      sx={{
        flexGrow: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
        height: "100%",
      }}
    >
      {cvId ? (
        <Box sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
        }}>
          <ErrorBoundary
            fallback={<p>Something went wrong with the CV preview.</p>}
          >
            <CVPreview cvId={cvId} />
          </ErrorBoundary>
        </Box>
      ) : (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            textAlign: "center",
            p: 3,
          }}
        >
          <Description sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
          <Typography variant="h5" color="text.secondary" gutterBottom>
            No CV Selected
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Please select a CV from the list in the panel to see a preview.
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default MyCVsView;
