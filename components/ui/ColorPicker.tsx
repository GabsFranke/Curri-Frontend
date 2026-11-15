"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Popover from "@mui/material/Popover";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import { useTranslations } from "next-intl";
import SwatchPicker, { type Swatch } from "@/components/ui/SwatchPicker";
import { hsvToRgb, normalizeHex, parseColor, rgbToHsv, toHex, type Hsv } from "@/utils/color";

export interface ColorPreset {
  /** The heading over the swatches, e.g. "Accents". */
  label: string;
  swatches: Swatch[];
}

export interface ColorPickerProps {
  label: string;
  /** A CSS colour; the picker writes hex ("#2c5282"), with alpha when the colour had it. */
  value: string;
  onChange: (value: string) => void;
  /** Swatches to pick in one click, in groups. */
  presets?: ColorPreset[];
}

const clamp01 = (number: number) => Math.min(1, Math.max(0, number));

/** The hue rail, from the hues themselves. */
const HUE_GRADIENT = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360]
  .map((h) => toHex(hsvToRgb({ h, s: 1, v: 1 })))
  .join(", ")})`;

const HSV_KEYS: Record<string, [keyof Hsv, number]> = {
  ArrowRight: ["s", 1],
  ArrowLeft: ["s", -1],
  ArrowUp: ["v", 1],
  ArrowDown: ["v", -1],
};

/** Home and End take the saturation (the area's value) to its ends. */
const SATURATION_ENDS: Record<string, number> = { Home: 0, End: 1 };

/**
 * A colour, in a panel: the label on the left, a swatch with its hex on the
 * right. The swatch opens a picker: saturation and brightness in one area
 * (drag, or arrow keys with Shift for big steps, Home and End for no or full
 * saturation), a hue slider, the hex field (applied on Enter or when it loses
 * focus, eight digits for a colour with alpha) and preset swatches. Escape
 * closes the picker and drops what was typed in the field.
 */
export default function ColorPicker({ label, value, onChange, presets = [] }: ColorPickerProps) {
  const t = useTranslations("common");
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const parsed = parseColor(value);
  const opacity = parsed?.a ?? 1;
  const hex = parsed ? toHex(parsed) : value;
  const [hsv, setHsv] = useState<Hsv>(() => (parsed ? rgbToHsv(parsed) : { h: 0, s: 0, v: 0 }));
  const [seen, setSeen] = useState(value);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  if (value !== seen) {
    // A new value (this picker's change arriving, a preset, an undo): move the picker to it, keeping the hue of a grey.
    setSeen(value);
    if (parsed && toHex(hsvToRgb(hsv, parsed.a)) !== toHex(parsed)) {
      const next = rgbToHsv(parsed);
      setHsv(next.s === 0 || next.v === 0 ? { ...next, h: hsv.h } : next);
    }
  }

  const pick = (next: Hsv) => {
    setHsv(next);
    setDraft(null);
    onChange(toHex(hsvToRgb(next, opacity)));
  };

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pick({ ...hsv, s: clamp01((event.clientX - rect.left) / rect.width), v: clamp01(1 - (event.clientY - rect.top) / rect.height) });
  };

  const handleAreaKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key in SATURATION_ENDS) {
      event.preventDefault();
      pick({ ...hsv, s: SATURATION_ENDS[event.key] });
      return;
    }
    const move = HSV_KEYS[event.key];
    if (!move) return;
    event.preventDefault();
    const [part, direction] = move;
    pick({ ...hsv, [part]: clamp01(hsv[part] + direction * (event.shiftKey ? 0.1 : 0.01)) });
  };

  const commitHex = (text: string | null) => {
    if (text === null) return true;
    const typed = normalizeHex(text);
    if (!typed) return false;
    setDraft(null);
    setInvalid(false);
    const color = parseColor(typed)!;
    // Eight digits carry their own alpha; six keep the colour's.
    const next = toHex(typed.length === 9 ? color : { ...color, a: opacity });
    if (next !== hex.toLowerCase()) onChange(next);
    return true;
  };

  const percent = (part: number) => Math.round(part * 100);

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: 1.25 }}>
      <Typography id={`${id}-label`} variant="body2" component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        {label}
      </Typography>
      <Box
        component="button"
        type="button"
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen(true)}
        sx={(theme) => ({
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          height: 28,
          pl: 0.5,
          pr: 0.875,
          borderRadius: `${theme.tokens.radius.sm}px`,
          border: 1,
          borderColor: open ? "primary.main" : "divider",
          bgcolor: "background.default",
          color: "text.primary",
          cursor: "pointer",
          font: "inherit",
          transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          "&:hover": { borderColor: open ? "primary.main" : "primary.line" },
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        })}
      >
        <Box
          component="span"
          aria-hidden
          style={{ backgroundColor: value }}
          sx={(theme) => ({
            width: 18,
            height: 18,
            borderRadius: `${theme.tokens.radius.sm - 2}px`,
            boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.text.primary, 0.16)}`,
          })}
        />
        <Box
          component="span"
          id={`${id}-value`}
          sx={(theme) => ({ typography: "caption", fontFamily: theme.tokens.font.mono, textTransform: "uppercase" })}
        >
          {hex}
        </Box>
      </Box>

      <Popover
        open={open}
        anchorEl={triggerRef.current}
        onClose={(_event, reason) => {
          // Escape drops a half-typed hex; any other way of closing applies it.
          if (reason !== "escapeKeyDown") commitHex(draft);
          setDraft(null);
          setInvalid(false);
          setOpen(false);
        }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": label,
            sx: (theme) => ({
              mt: 0.75,
              width: 252,
              p: 1.5,
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
              borderRadius: `${theme.tokens.radius.lg}px`,
              border: 1,
              borderColor: "divider",
              boxShadow: theme.tokens.shadow.md,
            }),
          },
        }}
      >
        <Typography variant="caption" component="h3" sx={{ m: 0, fontWeight: 600, color: "text.primary" }}>
          {label}
        </Typography>

        <Box
          role="slider"
          tabIndex={0}
          aria-label={t("ui.colorPicker.area")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent(hsv.s)}
          aria-valuetext={t("ui.colorPicker.areaValue", { saturation: percent(hsv.s), brightness: percent(hsv.v) })}
          onKeyDown={handleAreaKeys}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture?.(event.pointerId);
            event.currentTarget.focus();
            fromPointer(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture?.(event.pointerId)) fromPointer(event);
          }}
          style={{ backgroundColor: toHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 })) }}
          sx={(theme) => ({
            position: "relative",
            height: 136,
            borderRadius: `${theme.tokens.radius.sm}px`,
            backgroundImage: `linear-gradient(to top, ${theme.palette.common.black}, transparent), linear-gradient(to right, ${theme.palette.common.white}, transparent)`,
            cursor: "crosshair",
            touchAction: "none",
            "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          <Box
            aria-hidden
            style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: toHex(hsvToRgb(hsv)) }}
            sx={(theme) => ({
              position: "absolute",
              width: 14,
              height: 14,
              transform: "translate(-50%, -50%)",
              borderRadius: `${theme.tokens.radius.pill}px`,
              border: 2,
              borderColor: theme.palette.common.white,
              boxShadow: `0 0 0 1px ${alpha(theme.palette.common.black, 0.35)}`,
              pointerEvents: "none",
            })}
          />
        </Box>

        <Slider
          size="small"
          value={Math.round(hsv.h)}
          min={0}
          max={359}
          step={1}
          aria-label={t("ui.colorPicker.hue")}
          getAriaValueText={(h) => t("ui.colorPicker.hueValue", { degrees: h })}
          onChange={(_event, h) => pick({ ...hsv, h: h as number })}
          sx={(theme) => ({
            display: "block",
            mx: 0.75,
            width: "auto",
            py: 1,
            "& .MuiSlider-rail": { height: 10, opacity: 1, backgroundImage: HUE_GRADIENT, borderRadius: `${theme.tokens.radius.pill}px` },
            "& .MuiSlider-track": { display: "none" },
            "& .MuiSlider-thumb": {
              width: 14,
              height: 14,
              bgcolor: theme.palette.common.white,
              boxShadow: `0 0 0 1px ${alpha(theme.palette.common.black, 0.35)}`,
            },
          })}
        />

        <Box
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            height: 32,
            px: 1,
            borderRadius: `${theme.tokens.radius.sm}px`,
            border: 1,
            borderColor: invalid ? "error.main" : "divider",
            bgcolor: "background.default",
            "&:focus-within": { borderColor: invalid ? "error.main" : "primary.main" },
          })}
        >
          <Typography component="label" htmlFor={`${id}-hex`} variant="caption" sx={{ color: "text.secondary" }}>
            {t("ui.colorPicker.hex")}
          </Typography>
          <Box
            component="input"
            id={`${id}-hex`}
            autoFocus
            spellCheck={false}
            autoComplete="off"
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-hex-error` : undefined}
            value={draft ?? hex.replace(/^#/, "").toUpperCase()}
            onChange={(event) => {
              setDraft((event.target as HTMLInputElement).value);
              setInvalid(false);
            }}
            onBlur={() => {
              if (!commitHex(draft)) setDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                setInvalid(!commitHex(draft));
              }
            }}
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
              textTransform: "uppercase",
              textAlign: "right",
            })}
          />
        </Box>
        {invalid && (
          <Typography id={`${id}-hex-error`} variant="caption" role="alert" sx={{ mt: -1, color: "error.text" }}>
            {t("ui.colorPicker.hexError")}
          </Typography>
        )}

        {presets
          .filter((preset) => preset.swatches.length > 0)
          .map((preset) => (
            <Box key={preset.label} sx={{ "& .MuiTypography-root": { typography: "caption", color: "text.secondary" } }}>
              <SwatchPicker label={preset.label} swatches={preset.swatches} value={hex} onChange={onChange} />
            </Box>
          ))}
      </Popover>
    </Box>
  );
}
