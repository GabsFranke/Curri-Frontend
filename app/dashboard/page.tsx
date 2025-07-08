"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import logger from "@/lib/logger";
import { useUser } from "@auth0/nextjs-auth0";
import OverviewView from "@/components/dashboard/views/OverviewView";

export default function DashboardBasePage() {
  const { user, error, isLoading } = useUser();

  if (isLoading) {
    logger.debug("DashboardBasePage (Overview) loading user...");
    return <Typography>Loading dashboard...</Typography>;
  }

  if (error) {
    logger.error("DashboardBasePage (Overview) user error", {
      message: error.message,
    });
    return (
      <Box>
        <Typography color="error">
          Error loading user: {error.message}
        </Typography>
        <Typography>Please try logging out and logging back in.</Typography>
      </Box>
    );
  }

  if (!user) {
    logger.warn(
      "DashboardBasePage (Overview) no user found, should be handled by middleware."
    );
    return <Typography>Please log in to view the dashboard.</Typography>;
  }

  logger.debug("DashboardBasePage rendering OverviewView for user:", {
    userName: user.name,
  });
  return <OverviewView />;
}
