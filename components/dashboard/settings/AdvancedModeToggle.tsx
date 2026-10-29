"use client";

import React from "react";
import { Box, Switch, Typography } from "@mui/material";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { SettingRow } from "@/components/ui/SettingsSection";

const FEATURES = [
  "Compare any two profile versions",
  "View detailed profile version history",
  "Bypass auto mode to directly select specific agents",
  "Enable AI model selection in chat interface",
];

const AdvancedModeToggle: React.FC = () => {
  const { advancedMode, setAdvancedMode } = useUserSettingsStore();

  const handleToggle = (event: React.ChangeEvent<HTMLInputElement>) => {
    setAdvancedMode(event.target.checked);
  };

  return (
    <SettingRow
      title="Advanced mode"
      control={
        <Switch
          checked={advancedMode}
          onChange={handleToggle}
          color="primary"
          slotProps={{ input: { "aria-label": "Advanced mode" } }}
        />
      }
    >
      <Box
        component="ul"
        sx={(theme) => ({
          m: 0,
          pl: 2.5,
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          color: advancedMode ? "text.primary" : "text.secondary",
          transition: `color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
        })}
      >
        {FEATURES.map((feature) => (
          <Typography key={feature} component="li" variant="body2" color="inherit">
            {feature}
          </Typography>
        ))}
      </Box>
    </SettingRow>
  );
};

export default AdvancedModeToggle;
