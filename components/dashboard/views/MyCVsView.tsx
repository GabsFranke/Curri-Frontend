"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useActiveTaskStore } from "@/store/activeTaskStore";
import { Description } from "@mui/icons-material";

const MyCVsView = () => {
  const { currentCvId } = useActiveTaskStore();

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
      {currentCvId ? (
        <CVPreview cvId={currentCvId} />
      ) : (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            textAlign: "center",
            p: 3,
          }}
        >
          <Description sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
          <Typography variant="h5" color="text.secondary" gutterBottom>
            No CV Selected
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Please select a CV from the list in the panel to see a preview.
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default MyCVsView;
