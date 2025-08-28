"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";

const OverviewView = () => {
  const theme = useTheme();
  return (
    <Paper elevation={0} sx={{ p: 3, ...stylePatterns.card(theme) }}>
      <Typography variant="h5" component="h2" gutterBottom>
        Dashboard Overview
      </Typography>
      <Typography paragraph>
        Welcome to your Curri dashboard! This is a placeholder for the overview
        content.
      </Typography>
      <Typography paragraph>
        Here you might see quick stats, recent activity, or shortcuts to common
        actions.
      </Typography>
      {/* Add more placeholder content or structure as needed */}
      <Box mt={2}>
        <Typography variant="subtitle1">Quick Links (Example):</Typography>
        <ul>
          <li>
            <Typography>Create New CV</Typography>
          </li>
          <li>
            <Typography>View My Profile</Typography>
          </li>
          <li>
            <Typography>Browse Templates</Typography>
          </li>
        </ul>
      </Box>
    </Paper>
  );
};

export default OverviewView;
