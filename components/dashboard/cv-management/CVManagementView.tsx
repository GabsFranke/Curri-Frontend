"use client";

import React from "react";
import { Box } from "@mui/material";
import { useCVManagementStore } from "@/store/cvManagementStore";
import ApplicationDetail from "./ApplicationDetail";

/**
 * CVManagementView Component
 *
 * Simplified view for application management. The CV list is now handled
 * by CVListPanel in the sidebar, so this component only displays the
 * application details for the selected CV.
 *
 * Features:
 * - Application management for selected CV
 * - Full-width layout (CV list moved to sidebar)
 * - Auto-selection handled by CVListMaster to avoid redundant data fetching
 *
 * Requirements: 10.1, 11.1, 12.1, 12.3
 */
const CVManagementView: React.FC = () => {
  const { selectedCvId } = useCVManagementStore();

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        bgcolor: "background.default",
      }}
    >
      <ApplicationDetail cvId={selectedCvId} />
    </Box>
  );
};

export default CVManagementView;
