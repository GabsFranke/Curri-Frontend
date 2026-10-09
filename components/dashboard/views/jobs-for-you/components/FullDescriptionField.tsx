"use client";

import React from "react";
import { Box, TextField } from "@mui/material";
import { CUSTOM_DESCRIPTION_MAX_LENGTH, CUSTOM_DESCRIPTION_MIN_LENGTH } from "@/lib/jobs/jobUtils";

export const FULL_DESCRIPTION_HELP =
  "Copy it from the original posting. It is saved for you only and used for scoring and CV tailoring.";

/**
 * Why `text` cannot be saved as a full description, or null when it can
 * (blank means nothing to save; the field itself stops at 12000 characters).
 */
export function fullDescriptionError(text: string): string | null {
  const length = text.trim().length;
  return length > 0 && length < CUSTOM_DESCRIPTION_MIN_LENGTH
    ? `Paste at least ${CUSTOM_DESCRIPTION_MIN_LENGTH} characters (${length} so far).`
    : null;
}

export interface FullDescriptionFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Shown instead of the help text, e.g. from `fullDescriptionError` after a save attempt. */
  error?: string | null;
  label?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  minRows?: number;
}

/**
 * Multiline field for a job's full description: the help text (or the
 * error) and a character counter under it, at most 12000 characters.
 */
export default function FullDescriptionField({
  value,
  onChange,
  error,
  label = "Full description",
  disabled = false,
  autoFocus = false,
  minRows = 6,
}: FullDescriptionFieldProps) {
  const count = value.trim().length;
  return (
    <TextField
      fullWidth
      multiline
      minRows={minRows}
      maxRows={16}
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      autoFocus={autoFocus}
      error={Boolean(error)}
      helperText={
        <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
          <span>{error ?? FULL_DESCRIPTION_HELP}</span>
          <Box component="span" sx={{ flexShrink: 0 }}>
            {`${count.toLocaleString("en-US")} / ${CUSTOM_DESCRIPTION_MAX_LENGTH.toLocaleString("en-US")}`}
          </Box>
        </Box>
      }
      slotProps={{ htmlInput: { maxLength: CUSTOM_DESCRIPTION_MAX_LENGTH } }}
    />
  );
}
