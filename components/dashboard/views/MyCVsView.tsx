"use client";

import React, { useState } from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CVsDataTable from "@/components/features/cv-view/CVsDataTable";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { Resizable } from "re-resizable";

const MyCVsView = () => {
  const [selectedCvId, setSelectedCvId] = useState<string | null>(null);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 64px)",
      }}
    >
      <Resizable
        defaultSize={{
          width: "100%",
          height: "40%",
        }}
        minHeight="20%"
        maxHeight="80%"
        enable={{ top: false, right: false, bottom: true, left: false }}
      >
        <Paper elevation={0} sx={{ p: 3, height: "100%", overflow: "auto" }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <Typography variant="h5" component="h2" gutterBottom>
              My Generated CVs
            </Typography>
            <Button variant="contained">Create New CV</Button>
          </Box>
          <CVsDataTable onRowClick={setSelectedCvId} />
        </Paper>
      </Resizable>
      <Box sx={{ flexGrow: 1, p: 3, overflow: "auto" }}>
        <CVPreview cvId={selectedCvId} />
      </Box>
    </Box>
  );
};

export default MyCVsView;
