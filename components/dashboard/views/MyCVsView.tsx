"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Box, Typography } from "@mui/material";
import { useCvViewStore } from "@/store/cvViewStore";
import CVViewManager from "@/components/dashboard/cv-view/CVViewManager";
import ErrorBoundary from "@/components/error-boundary";

const MyCVsView: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { openCvIds, tabHistory } = useCvViewStore();

  // Check if we're on the root /dashboard/my-cvs page (not a specific CV)
  const isRootPage = pathname === "/dashboard/my-cvs";

  useEffect(() => {
    // Only redirect if we're on the root page and have tabs open
    if (isRootPage && openCvIds.length > 0) {
      const lastFocusedId = tabHistory[tabHistory.length - 1];
      if (lastFocusedId) {
        router.replace(`/dashboard/my-cvs/${lastFocusedId}`);
      }
    }
  }, [isRootPage, openCvIds, tabHistory, router]);

  // Show "No CV Selected" only when on root page with no tabs
  if (isRootPage && openCvIds.length === 0) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          p: 3,
        }}
      >
        <Typography variant="h6" color="text.secondary">
          No CV Selected
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Select a CV from the list to view it here
        </Typography>
      </Box>
    );
  }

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
        fallback={<p>Something went wrong with the CV preview.</p>}
      >
        <CVViewManager />
      </ErrorBoundary>
    </Box>
  );
};

export default MyCVsView;
