"use client";

import { useId, useState, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";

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
  /** The value stands for several that differ (the four page margins): it reads "Mixed" until it is set. */
  mixed?: boolean;
  onChange: (value: number) => void;
}

/** Digits after the point in a step (0.05 has 2). */
const placesOf = (step: number) => (String(step).split(".")[1] ?? "").length;

/**
 * One number set with a slider: the label on the left, a number field with
 * the unit on the right, the slider under them. The field takes any value
 * (past the slider's ends too) on Enter or when it loses focus, and the
 * arrow keys step it (Shift for ten steps); Escape puts the value back. A
 * slider that starts at 0 or above (a size) refuses negative values. While
 * dragging, both show the value under the thumb, even when the change
 * reaches `value` a moment later.
 */
export default function SliderRow({ label, value, min, max, step, unit, decimals, mixed = false, onChange }: SliderRowProps) {
  const t = useTranslations("common");
  const labelId = useId();
  const [dragged, setDragged] = useState<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [seen, setSeen] = useState({ value, mixed });
  if (value !== seen.value || mixed !== seen.mixed) {
    // The change arrived (or another one did, like an undo): show the value again.
    setSeen({ value, mixed });
    setDragged(null);
  }
  const places = Math.max(decimals ?? 2, placesOf(step));
  const format = (number: number) =>
    decimals === undefined ? String(Number(number.toFixed(places))) : number.toFixed(decimals);
  const shown = dragged ?? value;
  const isMixed = mixed && dragged === null;
  const text = isMixed ? t("ui.sliderRow.mixed") : `${format(shown)}${unit ? ` ${unit}` : ""}`;

  const set = (number: number) => {
    if (min >= 0 && number < 0) return;
    const next = Number(number.toFixed(places));
    setDragged(next);
    onChange(next);
  };

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const number = Number.parseFloat(draft);
    if (Number.isFinite(number) && (isMixed || number !== shown)) set(number);
  };

  const handleFieldKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape" && draft !== null) {
      event.preventDefault();
      event.stopPropagation();
      setDraft(null);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const typed = draft === null ? Number.NaN : Number.parseFloat(draft);
      const from = Number.isFinite(typed) ? typed : shown;
      setDraft(null);
      set(from + (event.key === "ArrowUp" ? 1 : -1) * step * (event.shiftKey ? 10 : 1));
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.25 }}>
        <Typography id={labelId} variant="body2" component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
          {label}
        </Typography>
        <Box
          sx={(theme) => ({
            flex: "none",
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            width: 84,
            height: 28,
            px: 0.75,
            borderRadius: `${theme.tokens.radius.sm}px`,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.default",
            transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:hover": { borderColor: "primary.line" },
            "&:focus-within": { borderColor: "primary.main", boxShadow: `0 0 0 1px ${theme.palette.primary.main}` },
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          })}
        >
          <Box
            component="input"
            type="text"
            inputMode="decimal"
            role="spinbutton"
            aria-labelledby={labelId}
            aria-valuenow={isMixed ? undefined : shown}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuetext={text}
            autoComplete="off"
            spellCheck={false}
            placeholder={isMixed ? t("ui.sliderRow.mixed") : undefined}
            value={draft ?? (isMixed ? "" : format(shown))}
            onChange={(event) => setDraft((event.target as HTMLInputElement).value)}
            onBlur={commit}
            onKeyDown={handleFieldKeys}
            sx={(theme) => ({
              flex: 1,
              minWidth: 0,
              p: 0,
              border: 0,
              outline: 0,
              bgcolor: "transparent",
              color: "text.primary",
              font: "inherit",
              typography: "caption",
              fontFamily: theme.tokens.font.mono,
              textAlign: "right",
              "&::placeholder": { color: "text.secondary", opacity: 1 },
            })}
          />
          {unit && (
            <Typography
              component="span"
              variant="caption"
              aria-hidden
              sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.secondary" })}
            >
              {unit}
            </Typography>
          )}
        </Box>
      </Box>
      <Slider
        size="small"
        value={Math.min(max, Math.max(min, shown))}
        min={min}
        max={max}
        step={step}
        aria-labelledby={labelId}
        getAriaValueText={() => text}
        onChange={(_event, next) => set(next as number)}
        sx={{ display: "block", py: 1.25, mx: 0.75, width: "auto", "& .MuiSlider-rail": { bgcolor: "divider", opacity: 1 } }}
      />
    </Box>
  );
}
