"use client";

import React from "react";
import { Box } from "@mui/material";
import CVViewManager from "@/components/dashboard/cv-view/CVViewManager";
import ErrorBoundary from "@/components/error-boundary";

/**
 * MyCVsView Component
 *
 * Unified view for CV management and preview with tabbed interface.
 * Always shows CVViewManager which includes:
 * - Permanent "Applications" tab for CV management
 * - Dynamic CV preview tabs
 *
 * The active tab is controlled by the route:
 * - /dashboard/my-cvs → Applications tab
 * - /dashboard/my-cvs/[id] → CV preview tab
 */
const MyCVsView: React.FC = () => {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
        overflowX: "hidden",
        height: "100%",
      }}
    >
      <ErrorBoundary
        fallback={<p>Something went wrong with the CV view.</p>}
      >
        <CVViewManager />
      </ErrorBoundary>
    </Box>
  );
};

export default MyCVsView;
