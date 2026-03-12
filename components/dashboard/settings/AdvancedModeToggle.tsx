"use client";

import React from "react";
import { Box, Stack, Switch, Typography } from "@mui/material";
import { useUserSettingsStore } from "@/store/userSettingsStore";

const AdvancedModeToggle: React.FC = () => {
  const { advancedMode, setAdvancedMode } = useUserSettingsStore();

  const handleToggle = (event: React.ChangeEvent<HTMLInputElement>) => {
    setAdvancedMode(event.target.checked);
  };

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 1,
        border: 1,
        borderColor: "divider",
      }}
    >
      {/* Header with toggle */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="body1" fontWeight={600}>
          Advanced Mode
        </Typography>
        <Switch
          checked={advancedMode}
          onChange={handleToggle}
          color="primary"
        />
      </Stack>

      {/* Feature list */}
      <Box
        sx={{
          pl: 2,
          borderLeft: 3,
          borderColor: advancedMode ? "primary.main" : "divider",
          transition: "border-color 0.2s ease-in-out",
        }}
      >
        <Stack spacing={0.75} component="ul" sx={{ m: 0, pl: 2 }}>
          <Typography
            component="li"
            variant="body2"
            color="text.secondary"
            sx={{ 
              opacity: advancedMode ? 1 : 0.6,
              transition: "opacity 0.2s ease-in-out",
            }}
          >
            Compare any two profile versions
          </Typography>
          <Typography
            component="li"
            variant="body2"
            color="text.secondary"
            sx={{ 
              opacity: advancedMode ? 1 : 0.6,
              transition: "opacity 0.2s ease-in-out",
            }}
          >
            View detailed profile version history
          </Typography>
          <Typography
            component="li"
            variant="body2"
            color="text.secondary"
            sx={{ 
              opacity: advancedMode ? 1 : 0.6,
              transition: "opacity 0.2s ease-in-out",
            }}
          >
            Bypass auto mode to directly select specific agents
          </Typography>
          <Typography
            component="li"
            variant="body2"
            color="text.secondary"
            sx={{ 
              opacity: advancedMode ? 1 : 0.6,
              transition: "opacity 0.2s ease-in-out",
            }}
          >
            Enable AI model selection in chat interface
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
};

export default AdvancedModeToggle;
