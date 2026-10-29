"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "@mui/utils";
import { useModelConfig } from "@/hooks/useModelConfig";
import { MODEL_PRICES, formatMoney, type PricedModel } from "@/lib/pricing";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import ProviderSelection from "./ProviderSelection";

/** The quality model each price in `lib/pricing` is for, matched on its id. */
const PRICED_MODEL_ID: Record<PricedModel, RegExp> = { glm: /glm/i, claude: /claude/i };

/** One priced model as a radio card: its name, its price per CV and per profile import. */
function PricedModelCard({ pricedModel, checked, onChoose }: { pricedModel: PricedModel; checked: boolean; onChoose: () => void }) {
  const prices = MODEL_PRICES[pricedModel];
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
      <input type="radio" name="priced-model" value={pricedModel} checked={checked} onChange={onChoose} style={visuallyHidden} />
      <Typography variant="body1" sx={{ fontWeight: 600 }}>
        {prices.label}
      </Typography>
      <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
        about {formatMoney(prices.cv)} per CV
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
        {formatMoney(prices.profileImport)} per profile import
      </Typography>
    </Box>
  );
}

/**
 * The model setting as a plain choice: GLM or Claude Sonnet, each with its
 * price per CV and per profile import from `lib/pricing`. Choosing one makes
 * it the quality model and quality the default mode. Advanced mode adds the
 * full model list (fast and quality) below; with no priced model on this
 * server, the full list shows on its own.
 */
export default function ModelChoice() {
  const qualityModelId = useUserSettingsStore((state) => state.qualityModelId);
  const modelGroup = useUserSettingsStore((state) => state.modelGroup);
  const advancedMode = useUserSettingsStore((state) => state.advancedMode);
  const setQualityModel = useUserSettingsStore((state) => state.setQualityModel);
  const setModelGroup = useUserSettingsStore((state) => state.setModelGroup);
  const { models, isLoading, error, getQualityModels, getDefaultQualityModel } = useModelConfig();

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
    const model = qualityModels.find((candidate) => PRICED_MODEL_ID[pricedModel].test(candidate.id));
    return model ? [{ pricedModel, modelId: model.id }] : [];
  });

  if (options.length === 0) {
    return <ProviderSelection />;
  }

  // The quality model in use: the one chosen, or the default the full list would pick.
  const activeQualityId =
    qualityModels.find((model) => model.id === qualityModelId)?.id ??
    (getDefaultQualityModel() ?? qualityModels[0])?.id;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box
        role="radiogroup"
        aria-label="Model"
        sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 1.5 }}
      >
        {options.map(({ pricedModel, modelId }) => (
          <PricedModelCard
            key={pricedModel}
            pricedModel={pricedModel}
            checked={modelGroup === "quality" && activeQualityId === modelId}
            onChoose={() => {
              setQualityModel(modelId);
              setModelGroup("quality");
            }}
          />
        ))}
      </Box>
      {advancedMode && (
        <Box component="section" aria-labelledby="all-models-title" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Typography id="all-models-title" variant="body2" component="h3" sx={{ fontWeight: 600 }}>
            All models
          </Typography>
          <ProviderSelection />
        </Box>
      )}
    </Box>
  );
}
