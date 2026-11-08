"use client";

import React, { useRef, useState } from "react";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import { useModelConfig } from "@/hooks/useModelConfig";
import { MODEL_LEVELS, type ModelGroup } from "@/lib/modelLevels";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ModelConfig, ThinkingLevel } from "@/types/modelConfig";
import { THINKING_LEVEL_LABELS, ThinkingMeter, currentThinkingLevel } from "../ThinkingMeter";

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
 * the model has it) and, in advanced mode, the model. It changes this chat only.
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
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const advancedMode = useUserSettingsStore((state) => state.advancedMode);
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

  const triggerLabel = levels
    ? `Chat options: ${current.label}, thinking ${THINKING_LEVEL_LABELS[currentThinkingLevel(levels, thinkingLevel)]}`
    : `Chat options: ${current.label}`;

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
            aria-label="Chat options"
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
                Answer with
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
                {groups.map(({ value, label, hint, Icon }) => {
                  const checked = value === selectedModelGroup;
                  return (
                    <Box
                      key={value}
                      component="button"
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      tabIndex={checked ? 0 : -1}
                      title={hint}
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
                      {label}
                    </Box>
                  );
                })}
              </Box>
              <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 0.75 }}>
                {activeModelName ? `${activeModelName}. ` : ""}
                {current.hint}
              </Typography>
            </Box>

            {levels && (
              <ThinkingMeter thinking={levels} value={thinkingLevel} onChange={onThinkingLevelChange} disabled={disabled} />
            )}

            {advancedMode && models.length > 0 && (
              <Box>
                <Typography id="chat-options-model" variant="eyebrow" component="div" sx={{ color: "text.secondary", mb: 0.75 }}>
                  Model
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

            <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
              This chat only. Change the default in{" "}
              <Link component={NextLink} href="/dashboard/settings#model" onClick={() => setOpen(false)}>
                Settings
              </Link>
              .
            </Typography>
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  );
}
