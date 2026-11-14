"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Box, Switch, Typography } from "@mui/material";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { SettingRow } from "@/components/ui/SettingsSection";

const FEATURES = ["bypassAuto", "modelSelection"] as const;

const AdvancedModeToggle: React.FC = () => {
  const t = useTranslations("app.settings.advancedMode");
  const { advancedMode, setAdvancedMode } = useUserSettingsStore();

  const handleToggle = (event: React.ChangeEvent<HTMLInputElement>) => {
    setAdvancedMode(event.target.checked);
  };

  return (
    <SettingRow
      title={t("title")}
      control={
        <Switch
          checked={advancedMode}
          onChange={handleToggle}
          color="primary"
          slotProps={{ input: { "aria-label": t("title") } }}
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
          <Typography key={feature} component="li" variant="body2" sx={{ color: "inherit" }}>
            {t(`features.${feature}`)}
          </Typography>
        ))}
      </Box>
    </SettingRow>
  );
};

export default AdvancedModeToggle;
