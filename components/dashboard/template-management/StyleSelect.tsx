"use client";

import { useTranslations } from "next-intl";
import Checkbox from "@mui/material/Checkbox";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import type { TemplateStyle } from "@/types/style.types";

export interface StyleSelectProps {
  /** Every style a template can be tagged with. */
  styles: TemplateStyle[];
  /** The ids of the template's styles. */
  selectedStyles: string[];
  /** Called with the ids after each toggle. */
  onChange: (styleIds: string[]) => void;
  label?: string;
  disabled?: boolean;
}

/** A template's style tags: a multiple choice of the known styles, shown by name. */
export default function StyleSelect({ styles, selectedStyles, onChange, label, disabled = false }: StyleSelectProps) {
  const t = useTranslations("cv.styleSelect");
  const nameOf = (styleId: string) => styles.find((style) => style.id === styleId)?.name ?? styleId;

  return (
    <TextField
      select
      fullWidth
      size="small"
      label={label ?? t("label")}
      disabled={disabled}
      value={selectedStyles}
      onChange={(event) => {
        const value = event.target.value as unknown as string[] | string;
        onChange(typeof value === "string" ? value.split(",") : value);
      }}
      slotProps={{
        select: {
          multiple: true,
          renderValue: (selected) => (selected as string[]).map(nameOf).join(", "),
        },
      }}
    >
      {styles.map((style) => (
        <MenuItem key={style.id} value={style.id} title={style.description || undefined}>
          <Checkbox size="small" checked={selectedStyles.includes(style.id)} sx={{ p: 0, mr: 1 }} />
          <ListItemText primary={style.name} slotProps={{ primary: { variant: "body2" } }} />
        </MenuItem>
      ))}
    </TextField>
  );
}
