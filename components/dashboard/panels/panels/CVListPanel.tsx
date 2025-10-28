"use client";

import React from "react";
import { useRouter, usePathname } from "next/navigation";
import { Box } from "@mui/material";
import CVListMaster from "@/components/dashboard/cv-management/CVListMaster";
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
 * - Selecting a CV updates the store and navigates to Applications view
 * - Preview button navigates to the CV detail page
 */
const CVListPanel = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { selectedCvId, setSelectedCv } = useCVManagementStore();

  const handleCvSelect = (cvId: string | null) => {
    // Update the selected CV in the store
    setSelectedCv(cvId);

    // Navigate to Applications view if not already there and a CV is selected
    if (cvId && pathname !== "/dashboard/my-cvs") {
      router.push("/dashboard/my-cvs");
    }
  };

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1,
        overflow: "hidden",
      }}
    >
      <CVListMaster selectedCvId={selectedCvId} onCvSelect={handleCvSelect} />
    </Box>
  );
};

export default CVListPanel;
