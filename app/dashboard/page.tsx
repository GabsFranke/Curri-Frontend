"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import logger from "@/lib/logger";
import { useUser } from "@auth0/nextjs-auth0"; // For accessing user information

// Placeholder for actual dashboard content/views
// import OverviewView from "@/components/dashboard/views/OverviewView";
// import ProfileView from "@/components/dashboard/views/ProfileView";
// import SettingsView from "@/components/dashboard/views/SettingsView";
// import MyCVsView from "@/components/dashboard/views/MyCVsView";
// import CVTemplatesView from "@/components/dashboard/views/CVTemplatesView";
// import CVGeneratorView from "@/components/dashboard/views/CVGeneratorView";

export default function DashboardPage() {
  const { user, error, isLoading } = useUser();

  logger.info("DashboardPage loaded", {
    user: user?.name,
    isLoading,
    error: error?.message,
  });

  if (isLoading) {
    return <Typography>Loading dashboard...</Typography>;
  }

  if (error) {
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
    // This case should ideally be handled by middleware redirecting to login
    // but as a fallback:
    return <Typography>Please log in to view the dashboard.</Typography>;
  }

  // Later, this component will use client-side routing (e.g. Next.js router or a simple state)
  // to render different views like ProfileView, SettingsView, etc.
  // For now, it's a simple welcome.

  return (
    <Paper elevation={3} sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Welcome to Your TalentCV Dashboard, {user.name || "User"}!
      </Typography>
      <Typography paragraph>
        This is your central hub for managing your profile, creating AI-powered
        CVs, and tracking your applications.
      </Typography>
      <Typography paragraph>
        Navigate using the sidebar to explore different sections.
      </Typography>
      {/* 
        Placeholder for dynamic view rendering based on client-side route:
        e.g. if (currentView === 'profile') return <ProfileView />; 
      */}
    </Paper>
  );
}
