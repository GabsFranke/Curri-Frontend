"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";

const OverviewView = () => {
  return (
    <Box sx={{ p: 3, height: "100vh" }}>
      <Typography variant="h5" component="h2" gutterBottom>
        Dashboard Overview
      </Typography>
      <Typography sx={{ marginBottom: "16px" }}>
        Welcome to your Curri dashboard! This is a placeholder for the overview
        content.
      </Typography>
      <Typography sx={{ marginBottom: "16px" }}>
        Here you might see quick stats, recent activity, or shortcuts to common
        actions.
      </Typography>
    </Box>
  );
};

export default OverviewView;
