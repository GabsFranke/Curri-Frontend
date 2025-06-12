"use client";

import React from "react";
import Box from "@mui/material/Box";
import CssBaseline from "@mui/material/CssBaseline";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import DashboardChatPanel from "@/components/features/cv/ChatInterface";
import logger from "@/lib/logger";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  logger.info("DashboardLayout loaded");

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <CssBaseline />
      <DashboardSidebar />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 2,
          maxHeight: "100vh",
          overflow: "auto",
        }}
      >
        {children}
      </Box>
      <DashboardChatPanel />
    </Box>
  );
}
