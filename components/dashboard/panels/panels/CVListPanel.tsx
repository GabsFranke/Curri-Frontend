"use client";

import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Box } from "@mui/material";
import CVListMaster from "@/components/dashboard/cv-management/CVListMaster";
import {
  APPLICATIONS_PATH,
  CV_FILTER_PARAM,
  NO_CV_FILTER,
  applicationsPath,
} from "@/components/dashboard/cv-management/cvRoutes";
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
 * - On the Applications page a card click filters the page to that CV
 *   (`?cv=<id>`; again shows all CVs) and the filtered CV is the one
 *   highlighted, not the store's selection
 */
const CVListPanel = () => {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedCvId, setSelectedCv } = useCVManagementStore();
  const onApplicationsPage = pathname === APPLICATIONS_PATH;
  const cvFilter = searchParams.get(CV_FILTER_PARAM);
  const filteredCvId = cvFilter && cvFilter !== NO_CV_FILTER ? cvFilter : null;

  const filterApplications = (cvId: string | null) =>
    router.replace(applicationsPath(cvId, searchParams.toString()), { scroll: false });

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
        selectedCvId={onApplicationsPage ? filteredCvId : selectedCvId}
        onCvSelect={onApplicationsPage ? filterApplications : setSelectedCv}
        openOnSelect={!onApplicationsPage}
      />
    </Box>
  );
};

export default CVListPanel;
