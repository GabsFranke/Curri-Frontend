"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Box } from "@mui/material";
import CVListMaster from "@/components/dashboard/cv-management/CVListMaster";
import { APPLICATIONS_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { useCVManagementStore } from "@/store/cvManagementStore";

/**
 * CVListPanel Component
 *
 * Panel component that displays the CV list in the dashboard sidebar.
 * Uses CVListMaster for advanced filtering, sorting, and search capabilities.
 *
 * Features:
 * - Integrated search, filter, and sort controls
 * - CV card display with thumbnails
 * - Quick actions (preview, download, favorite)
 * - Selecting a CV updates the store; the card itself opens the CV, or the
 *   Applications page from its Applications button
 * - On the Applications page a card click only selects the CV
 */
const CVListPanel = () => {
  const pathname = usePathname();
  const { selectedCvId, setSelectedCv } = useCVManagementStore();

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderColor: "divider",
        borderRadius: 0,
        overflow: "hidden",
      }}
    >
      <CVListMaster
        selectedCvId={selectedCvId}
        onCvSelect={setSelectedCv}
        openOnSelect={pathname !== APPLICATIONS_PATH}
      />
    </Box>
  );
};

export default CVListPanel;
