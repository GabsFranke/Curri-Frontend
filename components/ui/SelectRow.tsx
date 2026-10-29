"use client";

import { useId, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface SelectRowOption {
  value: string;
  label: string;
  /** Shown after the label in mono and muted, e.g. a weight's number. */
  hint?: string;
  /** The option and the chosen value show in this face (a font picker). */
  fontFamily?: string;
  /** The option and the chosen value show in this weight (a weight picker). */
  fontWeight?: number;
  /** Options with a group show under its heading, in the order the groups first appear. */
  group?: string;
}

export interface SelectRowProps {
  label: ReactNode;
  options: SelectRowOption[];
  /** The value in use; one of the options' values. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * One choice out of a list, in a panel: the label on the left, a compact
 * select on the right. Options can show in their own face or weight, under
 * group headings.
 */
export default function SelectRow({ label, options, value, onChange, disabled }: SelectRowProps) {
  const labelId = useId();
  const chosen = options.find((option) => option.value === value);

  const items: ReactNode[] = [];
  let group: string | undefined;
  for (const option of options) {
    if (option.group && option.group !== group) {
      group = option.group;
      items.push(
        <ListSubheader
          key={`group-${group}`}
          sx={(theme) => ({
            typography: "caption",
            fontFamily: theme.tokens.font.mono,
            textTransform: "uppercase",
            letterSpacing: "0.12em",
            color: "text.secondary",
            lineHeight: 2.75,
            bgcolor: "background.paper",
          })}
        >
          {group}
        </ListSubheader>
      );
    }
    items.push(
      <MenuItem
        key={option.value}
        value={option.value}
        sx={{ typography: "body2", gap: 1, fontFamily: option.fontFamily, fontWeight: option.fontWeight }}
      >
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          {option.label}
        </Box>
        {option.hint && (
          <Box
            component="span"
            sx={(theme) => ({ typography: "caption", fontFamily: theme.tokens.font.mono, color: "text.secondary" })}
          >
            {option.hint}
          </Box>
        )}
      </MenuItem>
    );
  }

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 9.75rem)", alignItems: "center", gap: 1.25 }}>
      <Typography id={labelId} variant="body2" component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        {label}
      </Typography>
      <TextField
        select
        size="small"
        value={chosen ? value : ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        slotProps={{
          select: {
            labelId,
            displayEmpty: true,
            renderValue: () => (
              <Box
                component="span"
                sx={{ fontFamily: chosen?.fontFamily, fontWeight: chosen?.fontWeight, color: chosen ? undefined : "text.secondary" }}
              >
                {chosen?.label ?? "Choose"}
              </Box>
            ),
            // Wider than the field when the options need it (font names in their own face).
            autoWidth: true,
            MenuProps: { slotProps: { paper: { sx: { maxHeight: 360, minWidth: "12.5rem" } } } },
          },
        }}
        sx={(theme) => ({
          minWidth: 0,
          "& .MuiInputBase-root": { borderRadius: `${theme.tokens.radius.sm}px`, bgcolor: "background.default" },
          "& .MuiSelect-select": {
            typography: "body2",
            py: 0.625,
            pl: 1,
            minHeight: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
        })}
      >
        {items}
      </TextField>
    </Box>
  );
}
