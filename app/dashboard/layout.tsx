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
          // bgcolor: 'background.default', // Example background
          p: 3,
          // Add more styling for the main content area if needed
          // For 3-column, this would be the middle column.
          // The actual 3-column split might involve more complex CSS/JS in DashboardSidebar and DashboardChatPanel
        }}
      >
        {children}
      </Box>
      <DashboardChatPanel />
    </Box>
  );
}
