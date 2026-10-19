"use client";

import React from "react";
import { Box } from "@mui/material";
import CVViewManager from "@/components/dashboard/cv-view/CVViewManager";

/**
 * MyCVsView Component
 *
 * Unified view for CV management and preview with tabbed interface.
 * Always shows CVViewManager which includes:
 * - Permanent "All CVs" tab: the gallery of every CV
 * - Dynamic CV preview tabs
 *
 * The active tab is controlled by the route:
 * - /dashboard/my-cvs: All CVs tab
 * - /dashboard/my-cvs/[id]: CV preview tab
 *
 * Applications have their own page, /dashboard/applications.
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
      <CVViewManager />
    </Box>
  );
};

export default MyCVsView;
