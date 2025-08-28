"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";
// import { useUser } from "@auth0/nextjs-auth0/client"; // Example

const SettingsView = () => {
  const theme = useTheme();
  // const { user } = useUser(); // Example

  return (
    <Paper elevation={0} sx={{ p: 3 }}>
      <Typography variant="h5" component="h2" gutterBottom>
        Settings
      </Typography>
      <Typography paragraph>
        Manage your account settings, subscription, and preferences here.
      </Typography>

      <Box sx={{ my: 3 }}>
        <Typography variant="h6" gutterBottom>
          Account Information
        </Typography>
        <Paper variant="outlined" sx={{ p: 2, ...stylePatterns.card(theme) }}>
          {/* Placeholder for user email, name, etc. */}
          <Typography>Email: placeholder@example.com</Typography>
          <Typography>Name: Placeholder User</Typography>
          <Button variant="outlined" size="small" sx={{ mt: 1 }}>
            Edit Account Info (Placeholder)
          </Button>
        </Paper>
      </Box>

      <Box sx={{ my: 3 }}>
        <Typography variant="h6" gutterBottom>
          Subscription
        </Typography>
        <Paper variant="outlined" sx={{ p: 2, ...stylePatterns.card(theme) }}>
          {/* Placeholder for subscription status and management link */}
          <Typography>Current Plan: Pro (Placeholder)</Typography>
          <Typography>Next Billing Date: 2025-06-27 (Placeholder)</Typography>
          <Button variant="contained" size="small" sx={{ mt: 1 }}>
            Manage Subscription (Placeholder)
          </Button>
        </Paper>
      </Box>

      <Box sx={{ my: 3 }}>
        <Typography variant="h6" gutterBottom>
          Preferences
        </Typography>
        <Paper variant="outlined" sx={{ p: 2, ...stylePatterns.card(theme) }}>
          {/* Placeholder for theme preference, notifications, etc. */}
          <Typography>Theme: Light/Dark (Placeholder)</Typography>
          <Typography>Notifications: Enabled (Placeholder)</Typography>
        </Paper>
      </Box>

      <Box sx={{ my: 3 }}>
        <Typography variant="h6" gutterBottom>
          Data Management
        </Typography>
        <Paper variant="outlined" sx={{ p: 2, ...stylePatterns.card(theme) }}>
          <Button variant="outlined" color="error" size="small">
            Delete Account (Placeholder)
          </Button>
        </Paper>
      </Box>
    </Paper>
  );
};

export default SettingsView;
