"use client";

import React from "react";
import { Box } from "@mui/material";
import CVViewManager from "@/components/features/cv-view/CVViewManager";
import ErrorBoundary from "@/components/error-boundary";

const MyCVsView: React.FC = () => {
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
      <ErrorBoundary
        fallback={<p>Something went wrong with the CV preview.</p>}
      >
        <CVViewManager />
      </ErrorBoundary>
    </Box>
  );
};

export default MyCVsView;
