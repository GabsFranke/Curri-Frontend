"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Box, Link, TextField } from "@mui/material";
import {
  CUSTOM_DESCRIPTION_MAX_LENGTH,
  CUSTOM_DESCRIPTION_MIN_LENGTH,
  pastedDescriptionLength,
} from "@/lib/jobs/jobUtils";
import { englishJobsT, type JobsT } from "../jobsT";

export const FULL_DESCRIPTION_HELP = englishJobsT("fullDescription.help");

/** The link that opens the optional field of the Tailor CV and Score dialogs. */
export const ADD_FULL_DESCRIPTION_LABEL = englishJobsT("fullDescription.add");

/** Fallback of a failed save of a pasted description. */
export const SAVE_DESCRIPTION_FAILED = englishJobsT("fullDescription.saveFailed");

/** The message for a text over the limit (shown as soon as it is pasted). */
function tooLongMessage(length: number, t: JobsT): string {
  return t("fullDescription.tooLong", { length, max: CUSTOM_DESCRIPTION_MAX_LENGTH });
}

/**
 * Why `text` cannot be saved as a full description, or null when it can
 * (blank means nothing to save). Counts what the backend counts
 * (`pastedDescriptionLength`).
 */
export function fullDescriptionError(text: string, t: JobsT = englishJobsT): string | null {
  const length = pastedDescriptionLength(text);
  if (length > CUSTOM_DESCRIPTION_MAX_LENGTH) return tooLongMessage(length, t);
  return length > 0 && length < CUSTOM_DESCRIPTION_MIN_LENGTH
    ? t("fullDescription.tooShort", { min: CUSTOM_DESCRIPTION_MIN_LENGTH, length })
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
  label,
  disabled = false,
  autoFocus = false,
  minRows = 6,
}: FullDescriptionFieldProps) {
  const t = useTranslations("jobsForYou");
  const format = useFormatter();
  const count = pastedDescriptionLength(value);
  const tooLong = count > CUSTOM_DESCRIPTION_MAX_LENGTH;
  return (
    <TextField
      fullWidth
      multiline
      minRows={minRows}
      maxRows={16}
      label={label ?? t("fullDescription.label")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      autoFocus={autoFocus}
      error={Boolean(error) || tooLong}
      helperText={
        <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
          {/* Errors from a save attempt are announced; the live length note is not (it changes per key). */}
          <span role={error ? "alert" : undefined}>
            {error ?? (tooLong ? tooLongMessage(count, t) : t("fullDescription.help"))}
          </span>
          <Box component="span" sx={{ flexShrink: 0 }}>
            {`${format.number(count)} / ${format.number(CUSTOM_DESCRIPTION_MAX_LENGTH)}`}
          </Box>
        </Box>
      }
    />
  );
}

/**
 * An optional `FullDescriptionField` behind the link "Add the full job
 * description (optional)" (D4), which expands in place and focuses the field.
 * A text or an error shows the field at once, so neither is ever hidden.
 */
export function CollapsedFullDescriptionField(props: FullDescriptionFieldProps) {
  const t = useTranslations("jobsForYou");
  const [expanded, setExpanded] = useState(false);
  if (!expanded && !props.value && !props.error) {
    return (
      <Link
        component="button"
        type="button"
        variant="body2"
        onClick={() => setExpanded(true)}
        disabled={props.disabled}
        sx={{ alignSelf: "flex-start", textAlign: "left" }}
      >
        {t("fullDescription.add")}
      </Link>
    );
  }
  return <FullDescriptionField {...props} autoFocus={expanded} />;
}
