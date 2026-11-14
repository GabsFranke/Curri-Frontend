"use client";

import { useLocale, useTranslations } from "next-intl";
import { TextField } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { CV_INSTRUCTIONS_MAX_LENGTH } from "@/lib/chat/cvAgentMessages";
import { intlLocale } from "@/lib/i18n/format";

/** The character count shows from here on, as the text nears the limit. */
const COUNT_FROM = CV_INSTRUCTIONS_MAX_LENGTH * 0.8;

interface CvInstructionsFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * Optional instructions for the AI that builds a CV ("leave out projects"),
 * sent in the first chat message with `withInstructions`. Up to
 * `CV_INSTRUCTIONS_MAX_LENGTH` characters.
 */
export default function CvInstructionsField({ value, onChange, disabled = false, sx }: CvInstructionsFieldProps) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const formatCount = (count: number) => count.toLocaleString(intlLocale(locale));
  return (
    <TextField
      fullWidth
      multiline
      minRows={2}
      maxRows={6}
      label={t("cvInstructions.label")}
      placeholder={t("cvInstructions.placeholder")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      helperText={
        value.length >= COUNT_FROM
          ? t("cvInstructions.count", { count: formatCount(value.length), max: formatCount(CV_INSTRUCTIONS_MAX_LENGTH) })
          : undefined
      }
      sx={sx}
      slotProps={{
        htmlInput: { maxLength: CV_INSTRUCTIONS_MAX_LENGTH },
        inputLabel: { shrink: true },
        formHelperText: { sx: { textAlign: "right" } },
      }}
    />
  );
}
