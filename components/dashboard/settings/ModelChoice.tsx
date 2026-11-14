"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "@mui/utils";
import { useModelConfig } from "@/hooks/useModelConfig";
import { MODEL_LEVELS, modelIdForGroup, type ModelGroup, type ModelLevel } from "@/lib/modelLevels";
import { MODEL_CV_PRICES, formatMoney } from "@/lib/pricing";
import type { ModelConfig } from "@/types/modelConfig";
import { useUserSettingsStore } from "@/store/userSettingsStore";

/** The model a level runs: the one chosen if this server still offers it, else the server's default for the level. */
function chosenModel(models: ModelConfig[], chosenId: string): ModelConfig | undefined {
  return models.find((model) => model.id === chosenId) ?? models.find((model) => model.isDefault) ?? models[0];
}

interface LevelRowProps {
  level: ModelLevel;
  models: ModelConfig[];
  model: ModelConfig;
  checked: boolean;
  onChoose: () => void;
  onModelChange: (modelId: string) => void;
}

/** One level as a radio row: its name and what it is for, then its model (a select when there are several) and the model's price. */
function LevelRow({ level, models, model, checked, onChoose, onModelChange }: LevelRowProps) {
  const t = useTranslations("app.settings.model");
  const { Icon } = level;
  const price = MODEL_CV_PRICES[model.id];
  // Two providers can offer a model of the same name, so the menu says whose each one is.
  const ambiguous = new Set(models.map((candidate) => candidate.name)).size < models.length;

  return (
    <Box
      sx={(theme) => ({
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        columnGap: 2,
        rowGap: 1.5,
        p: 2,
        minWidth: 0,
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
      <Box
        component="label"
        sx={{ flex: "1 1 16rem", minWidth: 0, display: "flex", alignItems: "flex-start", gap: 1.5, cursor: "pointer" }}
      >
        <input type="radio" name="default-level" value={level.value} checked={checked} onChange={onChoose} style={visuallyHidden} />
        <Icon fontSize="small" sx={{ mt: 0.25, flex: "none", color: checked ? "primary.text" : "text.secondary" }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            {t(`levels.${level.value}.label`)}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t(`levels.${level.value}.description`)}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ flex: "0 1 auto", minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.5 }}>
        {models.length >= 2 ? (
          <TextField
            select
            size="small"
            value={model.id}
            onChange={(event) => onModelChange(event.target.value)}
            slotProps={{
              htmlInput: { "aria-label": t("levelModel", { level: t(`levels.${level.value}.label`) }) },
              select: {
                renderValue: () => model.name,
                MenuProps: { slotProps: { paper: { sx: { minWidth: "12.5rem" } } } },
              },
            }}
            sx={(theme) => ({
              minWidth: "10rem",
              "& .MuiInputBase-root": { borderRadius: `${theme.tokens.radius.sm}px`, bgcolor: "background.default" },
              "& .MuiSelect-select": { typography: "body2", py: 0.625, pl: 1 },
            })}
          >
            {models.map((candidate) => (
              <MenuItem key={candidate.id} value={candidate.id} sx={{ typography: "body2", gap: 1 }}>
                <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                  {candidate.name}
                </Box>
                {ambiguous && (
                  <Typography variant="caption" component="span" sx={{ color: "text.secondary" }}>
                    {candidate.providerName}
                  </Typography>
                )}
              </MenuItem>
            ))}
          </TextField>
        ) : (
          <Typography variant="body2">{model.name}</Typography>
        )}
        {price !== undefined && (
          <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
            {t("perCv", { price: formatMoney(price) })}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/**
 * The model setting: Curri's three levels as a list of radio rows, the default
 * level checked. Each row names the model the level runs, a select when the
 * server offers more than one, with its estimated price per CV. A level with no
 * models on this server is left out. It also saves a default model per level
 * when none is stored or the stored one is no longer offered, since requests
 * send these ids, and moves a stored default level off Best when there is none.
 */
export default function ModelChoice() {
  const t = useTranslations("app.settings.model");
  const fastModelId = useUserSettingsStore((state) => state.fastModelId);
  const qualityModelId = useUserSettingsStore((state) => state.qualityModelId);
  const bestModelId = useUserSettingsStore((state) => state.bestModelId);
  const modelGroup = useUserSettingsStore((state) => state.modelGroup);
  const setFastModel = useUserSettingsStore((state) => state.setFastModel);
  const setQualityModel = useUserSettingsStore((state) => state.setQualityModel);
  const setBestModel = useUserSettingsStore((state) => state.setBestModel);
  const setModelGroup = useUserSettingsStore((state) => state.setModelGroup);
  const { models, isLoading, error } = useModelConfig();

  // An empty or retired id would leave the backend to pick its first provider's model, not the one shown as chosen.
  useEffect(() => {
    if (isLoading || models.length === 0) return;
    const saved: Record<ModelGroup, { id: string; save: (modelId: string) => void }> = {
      fast: { id: fastModelId, save: setFastModel },
      quality: { id: qualityModelId, save: setQualityModel },
      best: { id: bestModelId, save: setBestModel },
    };
    for (const level of MODEL_LEVELS) {
      const ofLevel = models.filter((model) => model.category === level.value);
      const { id, save } = saved[level.value];
      if (!id || !ofLevel.some((model) => model.id === id)) {
        const fallback = ofLevel.find((model) => model.isDefault) || ofLevel[0];
        if (fallback) save(fallback.id);
      }
    }
    if (modelGroup === "best" && !models.some((model) => model.category === "best")) setModelGroup("quality");
  }, [
    isLoading,
    models,
    fastModelId,
    qualityModelId,
    bestModelId,
    modelGroup,
    setFastModel,
    setQualityModel,
    setBestModel,
    setModelGroup,
  ]);

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{t("loadFailed")}</Alert>;
  }

  if (models.length === 0) {
    return <Alert severity="info">{t("noModels")}</Alert>;
  }

  const setters: Record<ModelGroup, (modelId: string) => void> = {
    fast: setFastModel,
    quality: setQualityModel,
    best: setBestModel,
  };
  const rows = MODEL_LEVELS.flatMap((level) => {
    const ofLevel = models.filter((model) => model.category === level.value);
    const model = chosenModel(ofLevel, modelIdForGroup(level.value, { fastModelId, qualityModelId, bestModelId }) ?? "");
    return model ? [{ level, models: ofLevel, model }] : [];
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography id="default-level-label" variant="body2" sx={{ fontWeight: 600 }}>
        {t("defaultLevel")}
      </Typography>
      <Box role="radiogroup" aria-labelledby="default-level-label" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {rows.map(({ level, models: ofLevel, model }) => (
          <LevelRow
            key={level.value}
            level={level}
            models={ofLevel}
            model={model}
            checked={modelGroup === level.value}
            onChoose={() => setModelGroup(level.value)}
            onModelChange={setters[level.value]}
          />
        ))}
      </Box>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {t("alwaysSame")}
      </Typography>
    </Box>
  );
}
