"use client";

import React from "react";
import { TextField } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { CV_INSTRUCTIONS_MAX_LENGTH } from "@/lib/chat/cvAgentMessages";

const CV_INSTRUCTIONS_LABEL = "Instructions for the AI (optional)";

/** The character count shows from here on, as the text nears the limit. */
const COUNT_FROM = CV_INSTRUCTIONS_MAX_LENGTH * 0.8;

const formatCount = (count: number) => count.toLocaleString("en-US");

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
  return (
    <TextField
      fullWidth
      multiline
      minRows={2}
      maxRows={6}
      label={CV_INSTRUCTIONS_LABEL}
      placeholder="For example: leave out projects, keep it to one page"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      helperText={
        value.length >= COUNT_FROM
          ? `${formatCount(value.length)} / ${formatCount(CV_INSTRUCTIONS_MAX_LENGTH)} characters`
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
