"use client";

import { useEffect } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PsychologyIcon from "@mui/icons-material/Psychology";
import { visuallyHidden } from "@mui/utils";
import { useModelConfig } from "@/hooks/useModelConfig";
import { MODEL_PRICES, formatMoney, type PricedModel } from "@/lib/pricing";
import type { ModelConfig } from "@/types/modelConfig";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import ProviderSelection from "./ProviderSelection";

/**
 * The model each price in `lib/pricing` was worked out for: Z.AI's GLM-5.1
 * and Claude Sonnet 5.5 on the Anthropic API. A card shows its provider's
 * quality model, and the price only when that model is this one.
 */
const PRICED_MODELS: Record<PricedModel, { provider: string; modelId: string }> = {
  glm: { provider: "zai", modelId: "GLM-5.1" },
  claude: { provider: "anthropic", modelId: "claude-sonnet-5-5" },
};

type Prices = (typeof MODEL_PRICES)[PricedModel];

/** A quality model as a radio card: its name and provider, and its estimated price per CV and per profile import. */
function ModelCard({ model, prices, checked, onChoose }: { model: ModelConfig; prices?: Prices; checked: boolean; onChoose: () => void }) {
  return (
    <Box
      component="label"
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        p: 2,
        minWidth: 0,
        cursor: "pointer",
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: checked ? "primary.main" : "divider",
        boxShadow: checked ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
        bgcolor: checked ? theme.palette.primary.soft : "transparent",
        transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: checked ? "primary.main" : "text.secondary" },
        "&:has(input:focus-visible)": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      <input type="radio" name="priced-model" value={model.id} checked={checked} onChange={onChoose} style={visuallyHidden} />
      <Typography variant="body1" sx={{ fontWeight: 600 }}>
        {model.name}
      </Typography>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {model.providerName}
      </Typography>
      {prices && (
        <>
          <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
            about {formatMoney(prices.cv)} per CV
          </Typography>
          <Typography
            variant="caption"
            sx={[{
              color: "text.secondary"
            }, (theme) => ({ fontFamily: theme.tokens.font.mono })]}>
            about {formatMoney(prices.profileImport)} per profile import
          </Typography>
        </>
      )}
    </Box>
  );
}

/**
 * The model setting: the default mode (fast or quality), then the quality
 * model as a plain choice of Z.AI's and Anthropic's, each with its estimated
 * price from `lib/pricing`. Advanced mode adds the full model list (fast and
 * quality) below; with neither provider on this server, the full list shows
 * on its own. It also saves the default fast and quality models when none is
 * stored or the stored one is no longer offered, since requests send these ids.
 */
export default function ModelChoice() {
  const fastModelId = useUserSettingsStore((state) => state.fastModelId);
  const qualityModelId = useUserSettingsStore((state) => state.qualityModelId);
  const modelGroup = useUserSettingsStore((state) => state.modelGroup);
  const advancedMode = useUserSettingsStore((state) => state.advancedMode);
  const setFastModel = useUserSettingsStore((state) => state.setFastModel);
  const setQualityModel = useUserSettingsStore((state) => state.setQualityModel);
  const setModelGroup = useUserSettingsStore((state) => state.setModelGroup);
  const { models, isLoading, error, getQualityModels, getDefaultQualityModel } = useModelConfig();

  // An empty or retired id would leave the backend to pick its first provider's model, not the one shown as chosen.
  useEffect(() => {
    if (isLoading || models.length === 0) return;
    const fastModels = models.filter((model) => model.category === "fast");
    const qualityModels = models.filter((model) => model.category === "quality");

    if (!fastModelId || !fastModels.find((model) => model.id === fastModelId)) {
      const defaultFast = fastModels.find((model) => model.isDefault) || fastModels[0];
      if (defaultFast) setFastModel(defaultFast.id);
    }

    if (!qualityModelId || !qualityModels.find((model) => model.id === qualityModelId)) {
      const defaultQuality = qualityModels.find((model) => model.isDefault) || qualityModels[0];
      if (defaultQuality) setQualityModel(defaultQuality.id);
    }
  }, [isLoading, models, fastModelId, qualityModelId, setFastModel, setQualityModel]);

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">Failed to load model configuration. Please try again later.</Alert>;
  }

  if (models.length === 0) {
    return <Alert severity="info">No models are currently available. Please contact support.</Alert>;
  }

  const qualityModels = getQualityModels();
  const options = (Object.keys(MODEL_PRICES) as PricedModel[]).flatMap((pricedModel) => {
    const { provider, modelId } = PRICED_MODELS[pricedModel];
    const model = qualityModels.find((candidate) => candidate.provider === provider);
    return model ? [{ model, prices: model.id === modelId ? MODEL_PRICES[pricedModel] : undefined }] : [];
  });

  // The quality model in use: the one chosen, or the default saved for it.
  const activeQualityId =
    qualityModels.find((model) => model.id === qualityModelId)?.id ??
    (getDefaultQualityModel() ?? qualityModels[0])?.id;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography id="default-model-type" variant="body2" sx={{ fontWeight: 600 }}>
            Default model type
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Choose whether to prioritize speed or quality by default
          </Typography>
        </Box>
        <ToggleButtonGroup
          value={modelGroup}
          exclusive
          size="small"
          onChange={(_event, value) => value && setModelGroup(value)}
          aria-labelledby="default-model-type"
          sx={{
            "& .MuiToggleButton-root": { gap: 0.75, px: 1.75 },
            "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": {
              bgcolor: "primary.soft",
              color: "text.primary",
            },
          }}
        >
          <ToggleButton value="quality">
            <PsychologyIcon fontSize="small" />
            Quality
          </ToggleButton>
          <ToggleButton value="fast">
            <FlashOnIcon fontSize="small" />
            Fast
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {options.length > 0 && (
        <Box
          role="radiogroup"
          aria-label="Quality model"
          sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 1.5 }}
        >
          {options.map(({ model, prices }) => (
            <ModelCard
              key={model.id}
              model={model}
              prices={prices}
              checked={activeQualityId === model.id}
              onChoose={() => setQualityModel(model.id)}
            />
          ))}
        </Box>
      )}

      {options.length === 0 ? (
        <ProviderSelection />
      ) : (
        advancedMode && (
          <Box component="section" aria-labelledby="all-models-title" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Typography id="all-models-title" variant="body2" component="h3" sx={{ fontWeight: 600 }}>
              All models
            </Typography>
            <ProviderSelection />
          </Box>
        )
      )}
    </Box>
  );
}
