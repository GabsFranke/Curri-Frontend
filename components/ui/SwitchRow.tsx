"use client";

import type { ReactNode } from "react";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";

export interface SwitchRowProps {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** A setting that is on or off, in a panel: its label on the left, the switch on the right. */
export default function SwitchRow({ label, checked, onChange, disabled }: SwitchRowProps) {
  return (
    <FormControlLabel
      label={label}
      labelPlacement="start"
      disabled={disabled}
      control={
        <Switch
          size="small"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          slotProps={{ input: { role: "switch" } }}
        />
      }
      sx={{
        m: 0,
        gap: 1.25,
        justifyContent: "space-between",
        "& .MuiFormControlLabel-label": { typography: "body2" },
      }}
    />
  );
}
