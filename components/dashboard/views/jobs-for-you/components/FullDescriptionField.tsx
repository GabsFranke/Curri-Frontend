"use client";

import React from "react";
import { Box, TextField } from "@mui/material";
import {
  CUSTOM_DESCRIPTION_MAX_LENGTH,
  CUSTOM_DESCRIPTION_MIN_LENGTH,
  cleanPastedDescription,
} from "@/lib/jobs/jobUtils";

export const FULL_DESCRIPTION_HELP =
  "Copy it from the original posting. It is saved for you only and used for scoring and CV tailoring.";

const formatCount = (count: number) => count.toLocaleString("en-US");

/** The message for a text over the limit (shown as soon as it is pasted). */
function tooLongMessage(length: number): string {
  return `Too long (${formatCount(length)} / ${formatCount(CUSTOM_DESCRIPTION_MAX_LENGTH)} characters). Shorten it to save it.`;
}

/**
 * Why `text` cannot be saved as a full description, or null when it can
 * (blank means nothing to save). Counts what the backend counts
 * (`cleanPastedDescription`).
 */
export function fullDescriptionError(text: string): string | null {
  const length = cleanPastedDescription(text).length;
  if (length > CUSTOM_DESCRIPTION_MAX_LENGTH) return tooLongMessage(length);
  return length > 0 && length < CUSTOM_DESCRIPTION_MIN_LENGTH
    ? `Paste at least ${CUSTOM_DESCRIPTION_MIN_LENGTH} characters (${length} so far).`
    : null;
}

export interface FullDescriptionFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Shown instead of the help text and announced, e.g. from `fullDescriptionError` or a failed save. */
  error?: string | null;
  label?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  minRows?: number;
}

/**
 * Multiline field for a job's full description: the help text (or the
 * error, announced) and a character counter under it. Nothing is cut: a
 * text over 12000 characters shows its length at once and cannot be saved.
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
  const count = cleanPastedDescription(value).length;
  const tooLong = count > CUSTOM_DESCRIPTION_MAX_LENGTH;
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
      error={Boolean(error) || tooLong}
      helperText={
        <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
          {/* Errors from a save attempt are announced; the live length note is not (it changes per key). */}
          <span role={error ? "alert" : undefined}>
            {error ?? (tooLong ? tooLongMessage(count) : FULL_DESCRIPTION_HELP)}
          </span>
          <Box component="span" sx={{ flexShrink: 0 }}>
            {`${formatCount(count)} / ${formatCount(CUSTOM_DESCRIPTION_MAX_LENGTH)}`}
          </Box>
        </Box>
      }
    />
  );
}
