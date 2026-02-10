"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import ProviderSelection from "@/components/dashboard/settings/ProviderSelection";
import { Divider } from "@mui/material";
import AdvancedModeToggle from "../settings/AdvancedModeToggle";
import TutorialReset from "../settings/TutorialReset";
import DataExport from "../settings/DataExport";
import AccountDeletion from "../settings/AccountDeletion";
import CookiePreferences from "../settings/CookiePreferences";

const SettingsView = () => {
  return (
    <Box
      sx={{ height: "100vh", overflow: "auto", bgcolor: "background.default" }}
    >
      <Box sx={{ maxWidth: 1400, mx: "auto", p: { xs: 2, sm: 3, md: 4 } }}>
        {/* Header */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" fontWeight={600} gutterBottom>
            Settings
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your account preferences
          </Typography>
        </Box>

        {/* Advanced Mode Settings */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Interface Preferences
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Customize your experience
          </Typography>
          <AdvancedModeToggle />
        </Box>

        <Divider />

        {/* AI Model Settings */}
        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            AI Model Preferences
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Choose your preferred models for fast and quality modes
          </Typography>
          <ProviderSelection />
        </Box>

        <Divider />

        {/* Tutorial Settings */}
        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Tutorial & Onboarding
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Manage your tutorial progress and restart the onboarding experience
          </Typography>
          <TutorialReset />
        </Box>

        <Divider />

        {/* Privacy & Data Settings */}
        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Privacy & Data
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Manage your personal data and account
          </Typography>
          <DataExport />
          <Box sx={{ mt: 3 }}>
            <CookiePreferences />
          </Box>
          <Box sx={{ mt: 3 }}>
            <AccountDeletion />
          </Box>
        </Box>

      </Box>
    </Box>
  );
};

export default SettingsView;
