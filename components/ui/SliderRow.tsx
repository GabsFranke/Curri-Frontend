"use client";

import { useId, useState } from "react";
import Box from "@mui/material/Box";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";

export interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Shown after the value, e.g. "pt" or "mm". */
  unit?: string;
  /** Digits after the point; without it the value shows as short as it can (11.5, 24). */
  decimals?: number;
  /** The value stands for several that differ (the four page margins): it reads "Mixed" until the slider is moved. */
  mixed?: boolean;
  onChange: (value: number) => void;
}

/**
 * One number set with a slider: the label on the left, the value in mono on
 * the right, the slider under them. While dragging it shows the value under
 * the thumb, even when the change reaches `value` a moment later.
 */
export default function SliderRow({ label, value, min, max, step, unit, decimals, mixed = false, onChange }: SliderRowProps) {
  const labelId = useId();
  const [dragged, setDragged] = useState<number | null>(null);
  const [seen, setSeen] = useState({ value, mixed });
  if (value !== seen.value || mixed !== seen.mixed) {
    // The change arrived (or another one did, like an undo): show the value again.
    setSeen({ value, mixed });
    setDragged(null);
  }
  const shown = dragged ?? value;
  const text =
    mixed && dragged === null
      ? "Mixed"
      : `${decimals === undefined ? Number(shown.toFixed(2)) : shown.toFixed(decimals)}${unit ? ` ${unit}` : ""}`;

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.25 }}>
        <Typography id={labelId} variant="body2" component="span">
          {label}
        </Typography>
        <Typography
          component="output"
          variant="caption"
          aria-hidden
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.secondary", whiteSpace: "nowrap" })}
        >
          {text}
        </Typography>
      </Box>
      <Slider
        size="small"
        value={shown}
        min={min}
        max={max}
        step={step}
        aria-labelledby={labelId}
        getAriaValueText={() => text}
        onChange={(_event, next) => {
          const number = next as number;
          setDragged(number);
          onChange(number);
        }}
        sx={{ display: "block", py: 1.25, mx: 0.75, width: "auto", "& .MuiSlider-rail": { bgcolor: "divider", opacity: 1 } }}
      />
    </Box>
  );
}
