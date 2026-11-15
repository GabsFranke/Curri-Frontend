"use client";

import React, { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
import Switch from "@mui/material/Switch";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import { visuallyHidden } from "@mui/utils";
import { useModelConfig } from "@/hooks/useModelConfig";
import { MODEL_LEVELS, modelIdForGroup, type ModelGroup } from "@/lib/modelLevels";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ModelConfig, ThinkingLevel } from "@/types/modelConfig";
import { ThinkingMeter, currentThinkingLevel } from "../ThinkingMeter";

const STEP_KEYS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** The trigger: the composer's square icon button, 30px with a quiet fill. */
const triggerSx = (theme: Theme) => ({
  width: 30,
  height: 30,
  flex: "none",
  borderRadius: `${theme.tokens.radius.sm + 2}px`,
  color: "text.secondary",
  bgcolor: "background.alternate",
  "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
  "&.Mui-disabled": { bgcolor: "background.alternate", color: "text.disabled" },
});

const focusRing = (theme: Theme) => ({
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
});

export interface ChatOptionsProps {
  disabled: boolean;
  selectedModelGroup: ModelGroup;
  onModelGroupChange: (group: ModelGroup) => void;
  activeModelId?: string;
  onModelChange: (modelId: string) => void;
  /** The active model's thinking control; the Thinking section shows only with it. */
  thinking?: ModelConfig["thinking"];
  /** The chosen level; undefined means the model's default. */
  thinkingLevel?: ThinkingLevel;
  onThinkingLevelChange: (level: ThinkingLevel) => void;
}

/**
 * One small button for how Curri answers. Its panel holds Answer with (Fast,
 * Standard or Best; Best only when the server has a Best model), Thinking (when
 * the model has it) and, in advanced mode, the model. A choice applies to this
 * chat; the switch at the bottom makes it the default for new chats.
 */
export default function ChatOptions({
  disabled,
  selectedModelGroup,
  onModelGroupChange,
  activeModelId,
  onModelChange,
  thinking,
  thinkingLevel,
  onThinkingLevelChange,
}: ChatOptionsProps) {
  const t = useTranslations("chat");
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const advancedMode = useUserSettingsStore((state) => state.advancedMode);
  const defaultGroup = useUserSettingsStore((state) => state.modelGroup);
  const defaultFastId = useUserSettingsStore((state) => state.fastModelId);
  const defaultQualityId = useUserSettingsStore((state) => state.qualityModelId);
  const defaultBestId = useUserSettingsStore((state) => state.bestModelId);
  const setDefaultGroup = useUserSettingsStore((state) => state.setModelGroup);
  const setDefaultFast = useUserSettingsStore((state) => state.setFastModel);
  const setDefaultQuality = useUserSettingsStore((state) => state.setQualityModel);
  const setDefaultBest = useUserSettingsStore((state) => state.setBestModel);
  const defaultNoteId = useId();
  const defaultSwitchId = useId();
  const { getFastModels, getQualityModels, getBestModels, getModelById } = useModelConfig();
  const modelsByGroup: Record<ModelGroup, ModelConfig[]> = {
    fast: getFastModels(),
    quality: getQualityModels(),
    best: getBestModels(),
  };
  // Best is offered only where the server has a Best model, and stays when it is the level in use.
  const groups = MODEL_LEVELS.filter(
    (level) => level.value !== "best" || modelsByGroup.best.length > 0 || selectedModelGroup === "best"
  );
  const current = groups.find((group) => group.value === selectedModelGroup) ?? groups[0];
  const CurrentIcon = current.Icon;
  const levels = thinking && thinking.levels.length > 0 ? thinking : undefined;
  const models = modelsByGroup[selectedModelGroup];
  const activeModelName = activeModelId ? getModelById(activeModelId)?.name : undefined;
  // There is always exactly one default, so the switch is on and fixed for the chat that matches it.
  const isDefault =
    defaultGroup === selectedModelGroup &&
    (!activeModelId ||
      modelIdForGroup(selectedModelGroup, {
        fastModelId: defaultFastId,
        qualityModelId: defaultQualityId,
        bestModelId: defaultBestId,
      }) === activeModelId);

  const makeDefault = () => {
    setDefaultGroup(selectedModelGroup);
    if (!activeModelId) return;
    const setModel = { fast: setDefaultFast, quality: setDefaultQuality, best: setDefaultBest }[selectedModelGroup];
    setModel(activeModelId);
  };

  const currentLabel = t(`options.level.${current.value}.label`);
  const triggerLabel = levels
    ? t("options.triggerWithThinking", { level: currentLabel, thinking: t(`thinkingMeter.level.${currentThinkingLevel(levels, thinkingLevel)}`) })
    : t("options.trigger", { level: currentLabel });
  const defaultNote = t("options.defaultNote");

  const close = () => {
    setOpen(false);
    anchorRef.current?.focus();
  };

  // Arrow keys move the choice and the focus through a radio group's radios.
  const moveChoice = (
    event: React.KeyboardEvent<HTMLElement>,
    count: number,
    index: number,
    choose: (next: number) => void
  ) => {
    const step = STEP_KEYS[event.key];
    if (!step || disabled) return;
    event.preventDefault();
    const next = (Math.max(index, 0) + step + count) % count;
    choose(next);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  const groupIndex = groups.findIndex((group) => group.value === selectedModelGroup);
  const modelIndex = models.findIndex((model) => model.id === activeModelId);

  return (
    <>
      <Tooltip title={open ? "" : triggerLabel}>
        <IconButton
          ref={anchorRef}
          aria-label={triggerLabel}
          aria-haspopup="true"
          aria-expanded={open}
          aria-controls={open ? "chat-options" : undefined}
          onClick={() => setOpen(!open)}
          sx={triggerSx}
        >
          <CurrentIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {/* In place, not portalled, so the phone sheet's focus trap keeps it; fixed, so the panel's overflow never clips it. */}
      <Popper
        open={open}
        anchorEl={anchorRef.current}
        placement="top-end"
        disablePortal
        popperOptions={{ strategy: "fixed" }}
        sx={(theme) => ({ zIndex: theme.zIndex.modal })}
      >
        <ClickAwayListener
          onClickAway={(event) => {
            if (anchorRef.current?.contains(event.target as Node)) return;
            setOpen(false);
          }}
        >
          <Paper
            id="chat-options"
            role="group"
            aria-label={t("options.panelLabel")}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                close();
              }
            }}
            sx={(theme) => ({
              mb: 1,
              p: 1.5,
              width: 280,
              maxWidth: "calc(100vw - 32px)",
              display: "flex",
              flexDirection: "column",
              gap: 2,
              border: 1,
              borderColor: "divider",
              borderRadius: `${theme.tokens.radius.lg}px`,
              boxShadow: theme.tokens.shadow.md,
            })}
          >
            <Box>
              <Typography id="chat-options-answer" variant="eyebrow" component="div" sx={{ color: "text.secondary", mb: 0.75 }}>
                {t("options.answerWith")}
              </Typography>
              <Box
                role="radiogroup"
                aria-labelledby="chat-options-answer"
                onKeyDown={(event: React.KeyboardEvent<HTMLElement>) =>
                  moveChoice(event, groups.length, groupIndex, (next) => onModelGroupChange(groups[next].value))
                }
                sx={(theme) => ({
                  display: "flex",
                  gap: 0.25,
                  p: 0.375,
                  borderRadius: `${theme.tokens.radius.sm + 3}px`,
                  border: 1,
                  borderColor: "divider",
                  bgcolor: "background.default",
                })}
              >
                {groups.map(({ value, Icon }) => {
                  const checked = value === selectedModelGroup;
                  return (
                    <Box
                      key={value}
                      component="button"
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      tabIndex={checked ? 0 : -1}
                      title={t(`options.level.${value}.hint`)}
                      disabled={disabled}
                      autoFocus={checked}
                      onClick={() => onModelGroupChange(value)}
                      sx={(theme) => ({
                        ...theme.typography.caption,
                        flex: "1 1 auto",
                        whiteSpace: "nowrap",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 0.5,
                        minHeight: 28,
                        px: 0.75,
                        border: 0,
                        borderRadius: `${theme.tokens.radius.sm}px`,
                        cursor: disabled ? "default" : "pointer",
                        color: checked ? "text.primary" : "text.secondary",
                        bgcolor: checked ? "background.alternate" : "transparent",
                        boxShadow: checked ? `0 0 0 1px ${theme.palette.divider}` : "none",
                        transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                        "&:disabled": { opacity: 0.6 },
                        ...focusRing(theme),
                        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                      })}
                    >
                      <Icon fontSize="inherit" />
                      {t(`options.level.${value}.label`)}
                    </Box>
                  );
                })}
              </Box>
              <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 0.75 }}>
                {activeModelName ? t("options.modelPrefix", { name: activeModelName }) : ""}
                {t(`options.level.${current.value}.hint`)}
              </Typography>
            </Box>

            {levels && (
              <ThinkingMeter thinking={levels} value={thinkingLevel} onChange={onThinkingLevelChange} disabled={disabled} />
            )}

            {advancedMode && models.length > 0 && (
              <Box>
                <Typography id="chat-options-model" variant="eyebrow" component="div" sx={{ color: "text.secondary", mb: 0.75 }}>
                  {t("options.model")}
                </Typography>
                <Box
                  role="radiogroup"
                  aria-labelledby="chat-options-model"
                  onKeyDown={(event: React.KeyboardEvent<HTMLElement>) =>
                    moveChoice(event, models.length, modelIndex, (next) => onModelChange(models[next].id))
                  }
                  sx={{ display: "flex", flexDirection: "column", gap: 0.25, maxHeight: 220, overflowY: "auto" }}
                >
                  {models.map((model, index) => {
                    const checked = model.id === activeModelId;
                    return (
                      <Box
                        key={model.id}
                        component="button"
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        tabIndex={checked || (modelIndex === -1 && index === 0) ? 0 : -1}
                        disabled={disabled}
                        onClick={() => onModelChange(model.id)}
                        sx={(theme) => ({
                          ...theme.typography.body2,
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          width: "100%",
                          flex: "none",
                          px: 1,
                          py: 0.75,
                          textAlign: "left",
                          color: "text.primary",
                          border: 1,
                          borderColor: checked ? "primary.line" : "transparent",
                          borderRadius: `${theme.tokens.radius.sm}px`,
                          bgcolor: checked ? "primary.soft" : "transparent",
                          cursor: disabled ? "default" : "pointer",
                          transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                          "&:hover:not(:disabled)": { bgcolor: checked ? "primary.soft" : "background.alternate" },
                          "&:disabled": { opacity: 0.6 },
                          ...focusRing(theme),
                          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                        })}
                      >
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" component="div" noWrap>
                            {model.name}
                          </Typography>
                          <Typography variant="caption" component="div" noWrap sx={{ color: "text.secondary" }}>
                            {model.providerName}
                          </Typography>
                        </Box>
                        {checked && <CheckIcon fontSize="small" sx={{ flex: "none", color: "primary.text" }} />}
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}

            {/* The row, not the switch, carries the tooltip, so it still shows while the switch is disabled. */}
            <Tooltip title={defaultNote} placement="top" describeChild>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                <Typography
                  variant="body2"
                  component="label"
                  htmlFor={defaultSwitchId}
                  sx={{ color: "text.primary", cursor: disabled || isDefault ? "default" : "pointer" }}
                >
                  {t("options.makeDefault")}
                </Typography>
                {/* Read with the switch where a tooltip only shows on a long press. */}
                <Box component="span" id={defaultNoteId} sx={visuallyHidden}>
                  {defaultNote}
                </Box>
                <Switch
                  id={defaultSwitchId}
                  size="small"
                  checked={isDefault}
                  disabled={disabled || isDefault}
                  onChange={makeDefault}
                  slotProps={{ input: { "aria-describedby": defaultNoteId } }}
                />
              </Box>
            </Tooltip>
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  );
}
