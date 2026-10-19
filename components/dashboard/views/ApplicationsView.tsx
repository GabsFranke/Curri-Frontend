"use client";

import React from "react";
import { Box } from "@mui/material";
import { CVManagementView } from "@/components/dashboard/cv-management";

/**
 * ApplicationsView Component
 *
 * The Applications page (/dashboard/applications): the applications of the
 * CV selected in the CV List panel. Clicking a card in the panel selects it
 * here instead of opening the CV.
 */
const ApplicationsView: React.FC = () => {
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
      <CVManagementView />
    </Box>
  );
};

export default ApplicationsView;
