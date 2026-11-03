"use client";

import React, { useId } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { ModelConfig, ThinkingLevel } from "@/types/modelConfig";

export const THINKING_LEVEL_LABELS: Record<ThinkingLevel, string> = {
  off: "Off",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
  on: "On",
};

type Thinking = NonNullable<ModelConfig["thinking"]>;

/** The level in use: the chosen one if the model lists it, else the model's default. */
export const currentThinkingLevel = (thinking: Thinking, value?: ThinkingLevel): ThinkingLevel =>
  value && thinking.levels.includes(value) ? value : thinking.default;

const STEP_KEYS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const STUB_HEIGHT = 4;
const SHORTEST_BAR = 6;
const BAR_RANGE = 18;

interface ThinkingMeterProps {
  /** The active model's thinking control. */
  thinking: Thinking;
  /** The chosen level; undefined means the model's default. */
  value?: ThinkingLevel;
  onChange: (level: ThinkingLevel) => void;
  disabled?: boolean;
}

/**
 * How hard the model thinks: one bar per level it offers, rising in height
 * with Off a flat stub, as a radio group. Bars up to the chosen level fill.
 * Arrow keys move the choice.
 */
export const ThinkingMeter: React.FC<ThinkingMeterProps> = ({ thinking, value, onChange, disabled = false }) => {
  const labelId = useId();
  const { levels } = thinking;
  const current = currentThinkingLevel(thinking, value);
  const currentIndex = levels.indexOf(current);
  const raised = levels.filter((level) => level !== "off").length;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const step = STEP_KEYS[event.key];
    if (!step || disabled) return;
    event.preventDefault();
    const next = (Math.max(currentIndex, 0) + step + levels.length) % levels.length;
    onChange(levels[next]);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  let raisedSoFar = 0;

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1, mb: 0.75 }}>
        <Typography id={labelId} variant="eyebrow" component="div" sx={{ color: "text.secondary" }}>
          Thinking
        </Typography>
        <Typography
          variant="caption"
          component="div"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.primary" })}
        >
          {THINKING_LEVEL_LABELS[current]}
          {current === thinking.default && (
            <Box component="span" sx={{ ml: 0.75, color: "text.secondary" }}>
              default
            </Box>
          )}
        </Typography>
      </Box>
      <Box role="radiogroup" aria-labelledby={labelId} onKeyDown={handleKeyDown} sx={{ display: "flex", gap: 0.5 }}>
        {levels.map((level, index) => {
          const checked = index === currentIndex;
          const filled = index <= currentIndex;
          let height = STUB_HEIGHT;
          if (level !== "off") {
            raisedSoFar += 1;
            height = SHORTEST_BAR + Math.round((BAR_RANGE * raisedSoFar) / raised);
          }
          const name = THINKING_LEVEL_LABELS[level];
          return (
            <Tooltip key={level} title={name}>
              <Box component="span" sx={{ display: "flex", flex: 1, minWidth: 0 }}>
                <Box
                  component="button"
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  aria-label={name}
                  tabIndex={checked ? 0 : -1}
                  disabled={disabled}
                  onClick={() => onChange(level)}
                  sx={(theme) => ({
                    width: "100%",
                    height: 32,
                    p: 0.25,
                    display: "flex",
                    alignItems: "flex-end",
                    border: 0,
                    bgcolor: "transparent",
                    borderRadius: `${theme.tokens.radius.sm}px`,
                    cursor: disabled ? "default" : "pointer",
                    transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                    "&:hover:not(:disabled)": { bgcolor: "background.alternate" },
                    "&:disabled": { opacity: 0.6 },
                    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
                    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                  })}
                >
                  <Box
                    component="span"
                    data-filled={filled}
                    sx={(theme) => ({
                      display: "block",
                      width: "100%",
                      height,
                      borderRadius: `${theme.tokens.radius.sm / 2}px`,
                      bgcolor: filled ? "primary.main" : "divider",
                    })}
                  />
                </Box>
              </Box>
            </Tooltip>
          );
        })}
      </Box>
      <Typography variant="caption" component="p" sx={{ m: 0, mt: 0.75, color: "text.secondary" }}>
        Higher levels think longer and cost more.
      </Typography>
    </Box>
  );
};

export default ThinkingMeter;
