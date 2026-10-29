"use client";

import type { KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { focusRing } from "@/components/public";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  /** The id of the group's visible label. */
  labelledBy: string;
  /** Labels in the mono font (amounts). */
  mono?: boolean;
}

/** A single choice as a row of segments (a radiogroup; arrow keys move the choice). */
export default function Segmented<T extends string>({ options, value, onChange, labelledBy, mono }: SegmentedProps<T>) {
  const index = options.findIndex((option) => option.value === value);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (Math.max(index, 0) + step + options.length) % options.length;
    onChange(options[next].value);
    const buttons = event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
    buttons[next]?.focus();
  };

  return (
    <Box
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={handleKeyDown}
      sx={(theme) => ({
        display: "inline-flex",
        flexWrap: "wrap",
        alignSelf: "flex-start",
        maxWidth: "100%",
        gap: "2px",
        p: "3px",
        borderRadius: `${theme.tokens.radius.md}px`,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
      })}
    >
      {options.map((option, i) => {
        const checked = option.value === value;
        return (
          <Box
            key={option.value}
            component="button"
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (index === -1 && i === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            sx={(theme) => ({
              typography: "body2",
              fontFamily: mono ? theme.tokens.font.mono : "inherit",
              fontWeight: 500,
              minHeight: 38,
              px: "14px",
              py: 1,
              border: 0,
              borderRadius: `${theme.tokens.radius.sm}px`,
              cursor: "pointer",
              bgcolor: checked ? "background.alternate" : "transparent",
              color: checked ? "text.primary" : "text.secondary",
              boxShadow: checked ? `0 0 0 1px ${alpha(theme.palette.text.primary, 0.22)}` : "none",
              transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
              "&:hover": { color: "text.primary" },
              "&:focus-visible": focusRing(theme),
            })}
          >
            {option.label}
          </Box>
        );
      })}
    </Box>
  );
}
