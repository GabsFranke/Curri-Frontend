"use client";

import { useId, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export interface Swatch {
  /** A CSS colour, e.g. "#1f3a5f". */
  value: string;
  /** Its accessible name, e.g. "Navy". */
  name: string;
}

export interface SwatchPickerProps {
  label: string;
  swatches: Swatch[];
  /** The colour now in use; no swatch is checked when it is none of them. */
  value: string | null;
  onChange: (value: string) => void;
}

/**
 * One colour out of a few: round swatches as a radio group, the chosen one
 * ringed in the accent. Tab reaches the chosen swatch (or the first); arrow
 * keys move the choice and the focus.
 */
export default function SwatchPicker({ label, swatches, value, onChange }: SwatchPickerProps) {
  const labelId = useId();
  const current = value?.trim().toLowerCase();
  const index = swatches.findIndex((swatch) => swatch.value.toLowerCase() === current);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (Math.max(index, 0) + step + swatches.length) % swatches.length;
    onChange(swatches[next].value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Typography id={labelId} variant="body2" component="span">
        {label}
      </Typography>
      <Box
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={handleKeyDown}
        sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}
      >
        {swatches.map((swatch, i) => {
          const checked = i === index;
          return (
            <Box
              component="button"
              type="button"
              role="radio"
              key={swatch.value}
              aria-checked={checked}
              tabIndex={checked || (index === -1 && i === 0) ? 0 : -1}
              aria-label={swatch.name}
              title={swatch.name}
              onClick={() => onChange(swatch.value)}
              style={{ backgroundColor: swatch.value }}
              sx={(theme) => ({
                width: 26,
                height: 26,
                p: 0,
                borderRadius: `${theme.tokens.radius.pill}px`,
                border: 2,
                borderColor: "background.paper",
                cursor: "pointer",
                boxShadow: `0 0 0 ${checked ? 2 : 1}px ${checked ? theme.palette.primary.main : theme.palette.divider}`,
                transition: `box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              })}
            />
          );
        })}
      </Box>
    </Box>
  );
}
