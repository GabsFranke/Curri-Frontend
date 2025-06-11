"use client";

import React from "react";
import Box from "@mui/material/Box";
import CssBaseline from "@mui/material/CssBaseline";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import DashboardChatPanel from "@/components/features/cv/ChatInterface"; // Updated path
import logger from "@/lib/logger";

// Note: Route protection for '/dashboard' should be handled by middleware.ts
// using withMiddlewareAuthRequired from @auth0/nextjs-auth0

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
