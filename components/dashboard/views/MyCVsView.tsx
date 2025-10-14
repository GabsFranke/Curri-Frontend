"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Box } from "@mui/material";
import { useCvViewStore } from "@/store/cvViewStore";
import CVViewManager from "@/components/dashboard/cv-view/CVViewManager";
import ErrorBoundary from "@/components/error-boundary";

const MyCVsView: React.FC = () => {
  const router = useRouter();
  const { openCvIds, tabHistory } = useCvViewStore();

  useEffect(() => {
    // If the user lands on the root CVs page and has tabs open,
    // redirect them to the most recently viewed CV.
    if (openCvIds.length > 0) {
      const lastFocusedId = tabHistory[tabHistory.length - 1];
      if (lastFocusedId) {
        router.replace(`/dashboard/my-cvs/${lastFocusedId}`);
      }
    }
  }, [openCvIds, tabHistory, router]);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
        overflowX: "hidden",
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
