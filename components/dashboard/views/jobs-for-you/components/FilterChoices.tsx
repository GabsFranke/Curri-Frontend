"use client";

import React from "react";
import { Box, ButtonBase } from "@mui/material";
import type { Theme } from "@mui/material/styles";

/** "<label>, N jobs": a choice's accessible name with its job count, when known. */
export function countedName(label: string, count: number | undefined): string {
  return count === undefined ? label : `${label}, ${count.toLocaleString("en-US")} ${count === 1 ? "job" : "jobs"}`;
}

const countSx = (theme: Theme, on: boolean) => ({
  typography: "caption",
  fontFamily: theme.tokens.font.mono,
  lineHeight: 1,
  color: on ? "primary.text" : "text.secondary",
});

export interface ChoiceChipProps {
  label: string;
  /** Jobs with this value (facets): shown in mono and read as "<label>, N jobs". */
  count?: number;
  selected: boolean;
  onClick: () => void;
  /** Accessible name when the visible label is short (e.g. "Up to 2 years" for "2"). */
  name?: string;
  /** The label is a number: it is set in mono. */
  numeric?: boolean;
}

/**
 * One choice of a filter: a round chip (`aria-pressed`), on the accent's tint
 * (`primary.soft`) when chosen, with its job count in mono.
 */
export function ChoiceChip({ label, count, selected, onClick, name, numeric = false }: ChoiceChipProps) {
  const accessibleName = countedName(name ?? label, count);
  return (
    <ButtonBase
      aria-pressed={selected}
      aria-label={accessibleName === label ? undefined : accessibleName}
      onClick={onClick}
      sx={(theme) => ({
        height: 30,
        minWidth: 30,
        px: 1.25,
        gap: 0.75,
        borderRadius: `${theme.tokens.radius.pill}px`,
        border: 1,
        borderColor: selected ? theme.palette.primary.line : "divider",
        bgcolor: selected ? theme.palette.primary.soft : "transparent",
        color: selected ? "text.primary" : "text.secondary",
        typography: "body2",
        fontWeight: selected ? 500 : 400,
        whiteSpace: "nowrap",
        transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: selected ? theme.palette.primary.line : "text.secondary", color: "text.primary" },
        "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    >
      <Box component="span" sx={numeric ? (theme) => ({ fontFamily: theme.tokens.font.mono }) : undefined}>
        {label}
      </Box>
      {count !== undefined && (
        <Box component="span" aria-hidden sx={(theme) => countSx(theme, selected)}>
          {count.toLocaleString("en-US")}
        </Box>
      )}
    </ButtonBase>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Jobs with this value, in mono. */
  count?: number;
}

export interface SegmentedChoiceProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  /** Receives a new value only (pressing the chosen one does nothing). */
  onChange: (value: T) => void;
  /** Accessible name of the group, when no visible label names it. */
  label?: string;
  /** Id of the visible label of the group. */
  labelledBy?: string;
  /** The segments share the whole width. */
  fullWidth?: boolean;
}

/**
 * A few exclusive choices side by side in one track (`aria-pressed` buttons
 * in a group): the chosen one is raised on the paper colour.
 */
export function SegmentedChoice<T extends string>({
  options,
  value,
  onChange,
  label,
  labelledBy,
  fullWidth = false,
}: SegmentedChoiceProps<T>) {
  return (
    <Box
      role="group"
      aria-label={label}
      aria-labelledby={labelledBy}
      sx={(theme) => ({
        display: fullWidth ? "flex" : "inline-flex",
        gap: "2px",
        p: "3px",
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.default",
        maxWidth: "100%",
      })}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const accessibleName = countedName(option.label, option.count);
        return (
          <ButtonBase
            key={option.value}
            aria-pressed={selected}
            aria-label={accessibleName === option.label ? undefined : accessibleName}
            onClick={() => {
              if (!selected) onChange(option.value);
            }}
            sx={(theme) => ({
              flex: fullWidth ? "1 1 0" : "none",
              minWidth: 0,
              minHeight: 30,
              px: 1.25,
              gap: 0.75,
              borderRadius: `${theme.tokens.radius.sm}px`,
              typography: "body2",
              fontWeight: 500,
              whiteSpace: "nowrap",
              color: selected ? "text.primary" : "text.secondary",
              bgcolor: selected ? "background.paper" : "transparent",
              boxShadow: selected ? `0 0 0 1px ${theme.palette.divider}, ${theme.tokens.shadow.sm}` : "none",
              transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
              "&:hover": { color: "text.primary" },
              "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
              "@media (prefers-reduced-motion: reduce)": { transition: "none" },
            })}
          >
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
              {option.label}
            </Box>
            {option.count !== undefined && (
              <Box component="span" aria-hidden sx={(theme) => countSx(theme, selected)}>
                {option.count.toLocaleString("en-US")}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
