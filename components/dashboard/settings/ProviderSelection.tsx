"use client";

import React from "react";
import {
  Box,
  Typography,
  Paper,
  Chip,
  ButtonBase,
  ToggleButton,
  ToggleButtonGroup,
  CircularProgress,
  Alert,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PsychologyIcon from "@mui/icons-material/Psychology";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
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

const ProviderSelection: React.FC = () => {
  const theme = useTheme();
  const {
    fastModelId,
    qualityModelId,
    setFastModel,
    setQualityModel,
    modelGroup,
    setModelGroup,
  } = useUserSettingsStore();

  const {
    models,
    isLoading,
    error,
    getFastModels,
    getQualityModels,
    getDefaultFastModel,
    getDefaultQualityModel,
  } = useModelConfig();
  const fastModels = getFastModels();
  const qualityModels = getQualityModels();

  // Auto-select default models if none selected
  React.useEffect(() => {
    if (!isLoading && models.length > 0) {
      // Set default fast model if not already set or if current selection is invalid
      if (!fastModelId || !fastModels.find((m) => m.id === fastModelId)) {
        const defaultFast = getDefaultFastModel() || fastModels[0];
        if (defaultFast) {
          setFastModel(defaultFast.id);
        }
      }

      // Set default quality model if not already set or if current selection is invalid
      if (
        !qualityModelId ||
        !qualityModels.find((m) => m.id === qualityModelId)
      ) {
        const defaultQuality = getDefaultQualityModel() || qualityModels[0];
        if (defaultQuality) {
          setQualityModel(defaultQuality.id);
        }
      }
    }
  }, [
    isLoading,
    models,
    fastModelId,
    qualityModelId,
    fastModels,
    qualityModels,
    getDefaultFastModel,
    getDefaultQualityModel,
    setFastModel,
    setQualityModel,
  ]);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load model configuration. Please try again later.
      </Alert>
    );
  }

  if (models.length === 0) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        No models are currently available. Please contact support.
      </Alert>
    );
  }

  const renderModelCard = (
    model: ModelConfig,
    isSelected: boolean,
    onSelect: () => void
  ) => (
    <ButtonBase
      key={model.id}
      onClick={onSelect}
      sx={{
        display: "block",
        textAlign: "left",
        borderRadius: 2,
        transition: "all 0.2s ease-in-out",
        "&:hover": {
          transform: "translateY(-2px)",
        },
      }}
    >
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          height: "100%",
          borderRadius: 2,
          border: `2px solid ${
            isSelected ? theme.palette.primary.main : theme.palette.divider
          }`,
          bgcolor: isSelected
            ? theme.palette.primary.main + "08"
            : "transparent",
          position: "relative",
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            borderColor: isSelected
              ? theme.palette.primary.main
              : theme.palette.action.selected,
            bgcolor: isSelected
              ? theme.palette.primary.main + "12"
              : theme.palette.action.hover,
          },
        }}
      >
        {/* Selection Indicator */}
        {isSelected && (
          <CheckCircleIcon
            sx={{
              position: "absolute",
              top: 10,
              right: 10,
              color: theme.palette.primary.main,
              fontSize: 20,
            }}
          />
        )}

        {/* Model Header */}
        <Box sx={{ mb: 1.5, pr: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 0.25 }}>
            <Typography
              variant="subtitle1"
              fontWeight={700}
              sx={{ fontSize: "0.9375rem" }}
            >
              {model.name}
            </Typography>
            {model.isRecommended && (
              <Chip
                label="Recommended"
                size="small"
                color="primary"
                sx={{
                  height: 18,
                  fontSize: "0.625rem",
                  fontWeight: 700,
                }}
              />
            )}
          </Box>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              display: "block",
              fontSize: "0.6875rem",
              fontWeight: 600,
              color: theme.palette.primary.main,
              mb: 0.5,
            }}
          >
            {model.providerName}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontSize: "0.8125rem", lineHeight: 1.4, mb: 0.75 }}
          >
            {model.description}
          </Typography>
          {model.useFor && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "block",
                fontSize: "0.75rem",
                fontStyle: "italic",
                opacity: 0.8,
              }}
            >
              Best for: {model.useFor}
            </Typography>
          )}
        </Box>

        {/* Cost Badge */}
        <Chip
          label={model.costLabel}
          size="small"
          color={getCostColor(model.costLabel)}
          sx={{
            height: 20,
            fontSize: "0.6875rem",
            fontWeight: 700,
          }}
        />
      </Paper>
    </ButtonBase>
  );

  return (
    <Box>
      {/* Model Type Toggle */}
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          mb: 3,
          borderRadius: 2,
          bgcolor: theme.palette.background.default,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
              Default Model Type
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Choose whether to prioritize speed or quality by default
            </Typography>
          </Box>
          <ToggleButtonGroup
            value={modelGroup}
            exclusive
            onChange={(_e, value) => value && setModelGroup(value)}
            aria-label="model preference"
            sx={{
              "& .MuiToggleButton-root": {
                px: 2.5,
                py: 1,
                border: `1.5px solid ${theme.palette.divider}`,
                "&.Mui-selected": {
                  bgcolor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                  borderColor: theme.palette.primary.main,
                  "&:hover": {
                    bgcolor: theme.palette.primary.dark,
                  },
                },
              },
            }}
          >
            <ToggleButton value="fast" aria-label="fast model">
              <FlashOnIcon sx={{ fontSize: 18, mr: 0.75 }} />
              <Typography variant="body2" fontWeight={500}>
                Fast
              </Typography>
            </ToggleButton>
            <ToggleButton value="quality" aria-label="quality model">
              <PsychologyIcon sx={{ fontSize: 18, mr: 0.75 }} />
              <Typography variant="body2" fontWeight={500}>
                Quality
              </Typography>
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Paper>

      {/* Fast Models Section */}
      <Box sx={{ mb: 4 }}>
        <Box sx={{ mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
          <FlashOnIcon
            sx={{ fontSize: 20, color: theme.palette.warning.main }}
          />
          <Typography variant="subtitle2" fontWeight={600}>
            Fast Models
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Select your preferred model for quick responses
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              lg: "repeat(3, 1fr)",
              xl: "repeat(4, 1fr)",
            },
            gap: 2,
          }}
        >
          {fastModels.map((model) =>
            renderModelCard(model, fastModelId === model.id, () =>
              setFastModel(model.id)
            )
          )}
        </Box>
      </Box>

      {/* Quality Models Section */}
      <Box>
        <Box sx={{ mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
          <PsychologyIcon
            sx={{ fontSize: 20, color: theme.palette.primary.main }}
          />
          <Typography variant="subtitle2" fontWeight={600}>
            Quality Models
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Select your preferred model for high-quality, thoughtful responses
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              lg: "repeat(3, 1fr)",
              xl: "repeat(4, 1fr)",
            },
            gap: 2,
            mb: 4,
          }}
        >
          {qualityModels.map((model) =>
            renderModelCard(model, qualityModelId === model.id, () =>
              setQualityModel(model.id)
            )
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default ProviderSelection;
