"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ColorPicker, { type ColorPreset } from "@/components/ui/ColorPicker";
import FontPicker from "@/components/ui/FontPicker";
import SelectRow from "@/components/ui/SelectRow";
import SliderRow from "@/components/ui/SliderRow";
import SwitchRow from "@/components/ui/SwitchRow";
import {
  fontWeightOptions,
  formatMultiValue,
  getControlType,
  getMultiValueLabels,
  parseMultiValue,
  parseUnitValue,
  weightValue,
  type StyleControlConfig,
} from "@/utils/styleControlUtils";

type Primitive = string | number | boolean;

export interface DynamicStyleControlProps {
  label: string;
  /** The variable's value now. */
  value: Primitive;
  /** From getControlType, given the template's own value so a slider's range stays put while the value moves. */
  config: StyleControlConfig;
  onChange: (value: Primitive) => void;
  /** The template's own value: the ranges of a multi-value's parts come from it. */
  baseValue?: Primitive;
  /** Swatches a colour's picker offers. */
  presets?: ColorPreset[];
}

/** A number as written in a style value, without float noise (0.30000000000000004 is 0.3). */
const plain = (number: number) => Number(number.toFixed(4));

/** A slider row for a length that keeps its unit; the range widens to take a value typed past its ends. */
function LengthRow({
  label,
  value,
  unit,
  config,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  config: StyleControlConfig;
  onChange: (value: number) => void;
}) {
  return (
    <SliderRow
      label={label}
      value={value}
      min={Math.min(config.min ?? 0, value)}
      max={Math.max(config.max ?? 100, value)}
      step={config.step ?? 1}
      unit={unit || undefined}
      onChange={(next) => onChange(plain(next))}
    />
  );
}

/** Anything without a better control: a compact mono field, applied on Enter or when it loses focus. */
function TextRow({ label, value, onChange }: { label: string; value: Primitive; onChange: (value: Primitive) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const apply = () => {
    if (draft === null) return;
    setDraft(null);
    const text = draft.trim();
    // A number's field never empties it: "" would write a blank into a numeric variable.
    if (text === String(value) || (typeof value === "number" && text === "")) return;
    onChange(typeof value === "number" && text !== "" && !Number.isNaN(Number(text)) ? Number(text) : text);
  };
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 9.75rem)", alignItems: "center", gap: 1.25 }}>
      <Typography component="label" htmlFor={id} variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        {label}
      </Typography>
      <Box
        component="input"
        id={id}
        value={draft ?? String(value)}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => setDraft((event.target as HTMLInputElement).value)}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.key === "Enter") apply();
          if (event.key === "Escape") setDraft(null);
        }}
        sx={(theme) => ({
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          height: 28,
          px: 0.75,
          borderRadius: `${theme.tokens.radius.sm}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.default",
          color: "text.primary",
          font: "inherit",
          typography: "caption",
          fontFamily: theme.tokens.font.mono,
          "&:hover": { borderColor: "primary.line" },
          "&:focus-visible": { outline: 0, borderColor: "primary.main", boxShadow: `0 0 0 1px ${theme.palette.primary.main}` },
        })}
      />
    </Box>
  );
}

/** Two or four lengths in one value ("4px 8px"): a slider for each, under the variable's name. */
function MultiValueRow({
  label,
  value,
  baseValue,
  onChange,
}: {
  label: string;
  value: string;
  baseValue: string;
  onChange: (value: string) => void;
}) {
  const tCommon = useTranslations("common");
  const id = useId();
  const parts = parseMultiValue(value)!;
  const baseParts = parseMultiValue(baseValue);
  const names = getMultiValueLabels(parts.length, tCommon);
  return (
    <Box role="group" aria-labelledby={id} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Typography id={id} variant="body2" component="span">
        {label}
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, pl: 1.25, borderLeft: 2, borderColor: "divider" }}>
        {parts.map((part, index) => {
          const base = baseParts?.length === parts.length ? baseParts[index] : part;
          const config = getControlType(label, `${base.value}${base.unit}`, undefined, tCommon);
          return (
            <LengthRow
              key={names[index] + index}
              label={names[index]}
              value={part.value}
              unit={part.unit}
              config={config}
              onChange={(next) =>
                onChange(formatMultiValue(parts.map((item, i) => (i === index ? { ...item, value: next } : item))))
              }
            />
          );
        })}
      </Box>
    </Box>
  );
}

/**
 * One style variable's control, by its type: a colour picker, a font picker,
 * a slider with a number field (keeping the unit), a switch, a select of
 * named weights or keywords, sliders for a multi-value, or a text field for
 * anything else. A value that does not fit its type (an "auto" where the
 * template had a length) gets the text field.
 */
export function DynamicStyleControl({ label, value, config, onChange, baseValue, presets }: DynamicStyleControlProps) {
  const tCommon = useTranslations("common");
  const text = String(value);

  switch (config.type) {
    case "BOOLEAN":
      if (typeof value === "boolean") return <SwitchRow label={label} checked={value} onChange={onChange} />;
      break;

    case "COLOR":
      return <ColorPicker label={label} value={text} presets={presets} onChange={onChange} />;

    case "FONT_SELECT":
      return <FontPicker label={label} value={text} onChange={onChange} />;

    case "WEIGHT":
      return (
        <SelectRow
          label={label}
          value={weightValue(value) ?? ""}
          options={fontWeightOptions(tCommon).map((weight) => ({ ...weight, hint: weight.value, fontWeight: Number(weight.value) }))}
          onChange={(next) => onChange(typeof value === "number" ? Number(next) : next)}
        />
      );

    case "SELECT":
      return <SelectRow label={label} value={text.trim().toLowerCase()} options={config.options ?? []} onChange={onChange} />;

    case "SLIDER_UNIT": {
      const parsed = parseUnitValue(text.trim());
      if (!parsed) break;
      return (
        <LengthRow
          label={label}
          value={parsed.value}
          unit={parsed.unit}
          config={config}
          onChange={(next) => onChange(`${next}${parsed.unit}`)}
        />
      );
    }

    case "NUMBER": {
      const number = typeof value === "number" ? value : Number(text.trim());
      if (typeof value === "boolean" || text.trim() === "" || !Number.isFinite(number)) break;
      return (
        <LengthRow
          label={label}
          value={number}
          unit=""
          config={config}
          onChange={(next) => onChange(typeof value === "number" ? next : String(next))}
        />
      );
    }

    case "MULTI_VALUE":
      if (!parseMultiValue(text)) break;
      return <MultiValueRow label={label} value={text} baseValue={String(baseValue ?? value)} onChange={onChange} />;
  }

  return <TextRow label={label} value={value} onChange={onChange} />;
}
