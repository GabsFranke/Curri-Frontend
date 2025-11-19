"use client";

import React from "react";
import {
  Box,
  Paper,
  Stack,
  Switch,
  Typography,
  FormControlLabel,
  Alert,
} from "@mui/material";
import { Settings as SettingsIcon } from "@mui/icons-material";
import { useUserSettingsStore } from "@/store/userSettingsStore";

const AdvancedModeToggle: React.FC = () => {
  const { advancedMode, setAdvancedMode } = useUserSettingsStore();

  const handleToggle = (event: React.ChangeEvent<HTMLInputElement>) => {
    setAdvancedMode(event.target.checked);
  };

  return (
    <Paper
      elevation={0}
      sx={{
        p: 3,
        border: 1,
        borderColor: "divider",
      }}
    >
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <SettingsIcon color="primary" />
          <Box flex={1}>
            <FormControlLabel
              control={
                <Switch
                  checked={advancedMode}
                  onChange={handleToggle}
                  color="primary"
                />
              }
              label={
                <Typography variant="body1" fontWeight={600}>
                  Advanced Mode
                </Typography>
              }
            />
          </Box>
        </Stack>

        <Typography variant="body2" color="text.secondary">
          {advancedMode
            ? "Advanced features are enabled. You can compare any versions, see detailed history, and access power-user controls."
            : "Simple mode is active. You'll see streamlined interfaces focused on the most common tasks."}
        </Typography>

        {advancedMode && (
          <Alert severity="info" sx={{ mt: 1 }}>
            <Typography variant="body2">
              <strong>Advanced features enabled:</strong>
            </Typography>
            <ul style={{ margin: "8px 0 0 0", paddingLeft: 20 }}>
              <li>Compare any two versions in version history</li>
              <li>View detailed version timelines</li>
              <li>Access technical metadata and version numbers</li>
            </ul>
          </Alert>
        )}
      </Stack>
    </Paper>
  );
};

export default AdvancedModeToggle;
