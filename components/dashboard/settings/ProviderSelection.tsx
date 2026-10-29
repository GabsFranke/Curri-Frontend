"use client";

import React from "react";
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
} from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PsychologyIcon from "@mui/icons-material/Psychology";
import { ModelConfig } from "@/types/modelConfig";
import { useModelConfig } from "@/hooks/useModelConfig";
import { useUserSettingsStore } from "@/store/userSettingsStore";

const getCostColor = (
  costLabel: string
): "success" | "info" | "warning" | "error" => {
  switch (costLabel) {
    case "Very Cheap":
      return "success";
    case "Cheap":
      return "success";
    case "Moderate":
      return "info";
    case "Expensive":
      return "warning";
    case "Premium":
      return "error";
    default:
      return "info";
  }
};

/** A small soft label: the colour's tint, its line and its text shade. */
const softLabelSx = (color: "primary" | "success" | "info" | "warning" | "error") => ({
  display: "inline-flex",
  alignItems: "center",
  px: 0.75,
  borderRadius: "999px",
  border: 1,
  borderColor: `${color}.line`,
  bgcolor: `${color}.soft`,
  color: `${color}.text`,
  typography: "caption",
  fontWeight: 600,
  whiteSpace: "nowrap",
});

/**
 * Every fast and quality model, to choose one of each. It sits under
 * ModelChoice, which holds the default mode and saves the default models.
 */
const ProviderSelection: React.FC = () => {
  const { fastModelId, qualityModelId, setFastModel, setQualityModel } = useUserSettingsStore();

  const { models, isLoading, error, getFastModels, getQualityModels } = useModelConfig();
  const fastModels = getFastModels();
  const qualityModels = getQualityModels();

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        Failed to load model configuration. Please try again later.
      </Alert>
    );
  }

  if (models.length === 0) {
    return (
      <Alert severity="info">
        No models are currently available. Please contact support.
      </Alert>
    );
  }

  const renderModelCard = (
    model: ModelConfig,
    group: "fast" | "quality",
    isSelected: boolean,
    onSelect: () => void
  ) => (
    <Box
      key={model.id}
      component="label"
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 0.5,
        p: 2,
        minWidth: 0,
        cursor: "pointer",
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: isSelected ? "primary.main" : "divider",
        boxShadow: isSelected ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
        bgcolor: isSelected ? theme.palette.primary.soft : "transparent",
        transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: isSelected ? "primary.main" : "text.secondary" },
        "&:has(input:focus-visible)": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      <input
        type="radio"
        name={`${group}-model`}
        value={model.id}
        checked={isSelected}
        onChange={onSelect}
        style={visuallyHidden}
      />
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {model.name}
        </Typography>
        {model.isRecommended && <Box component="span" sx={softLabelSx("primary")}>Recommended</Box>}
      </Box>
      <Typography variant="caption" sx={{ color: "primary.text" }}>
        {model.providerName}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {model.description}
      </Typography>
      {model.useFor && (
        <Typography variant="caption" color="text.secondary">
          Best for: {model.useFor}
        </Typography>
      )}
      <Box component="span" sx={{ ...softLabelSx(getCostColor(model.costLabel)), mt: 0.5 }}>
        {model.costLabel}
      </Box>
    </Box>
  );

  const modelGrid = (
    label: string,
    group: "fast" | "quality",
    groupModels: ModelConfig[],
    selectedId: string,
    onSelect: (id: string) => void
  ) => (
    <Box
      role="radiogroup"
      aria-label={label}
      sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 1.5 }}
    >
      {groupModels.map((model) =>
        renderModelCard(model, group, selectedId === model.id, () => onSelect(model.id))
      )}
    </Box>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {/* Fast Models Section */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 0.75 }}>
            <FlashOnIcon fontSize="small" sx={{ color: "warning.text" }} />
            Fast models
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select your preferred model for quick responses
          </Typography>
        </Box>
        {modelGrid("Fast models", "fast", fastModels, fastModelId, setFastModel)}
      </Box>

      {/* Quality Models Section */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 0.75 }}>
            <PsychologyIcon fontSize="small" sx={{ color: "primary.text" }} />
            Quality models
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select your preferred model for high-quality, thoughtful responses
          </Typography>
        </Box>
        {modelGrid("Quality models", "quality", qualityModels, qualityModelId, setQualityModel)}
      </Box>
    </Box>
  );
};

export default ProviderSelection;
