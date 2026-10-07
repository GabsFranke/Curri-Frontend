"use client";

import React from "react";
import { Typography } from "@mui/material";
import type { TypographyProps } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import { formatSalaryRange } from "@/lib/jobs/jobUtils";

export interface SalaryDisplayProps {
  /** Annual minimum (`JobListing.salaryMin`). */
  min?: number;
  /** Annual maximum (`JobListing.salaryMax`). */
  max?: number;
  /** ISO 4217 code, defaults to USD. */
  currency?: string;
  /** Text shown when no salary is known; without it the component renders nothing. */
  fallback?: string;
  variant?: TypographyProps["variant"];
  sx?: SxProps<Theme>;
}

/** Annual salary range in compact notation, e.g. "$120K - $150K/yr". */
export default function SalaryDisplay({
  min,
  max,
  currency,
  fallback,
  variant = "body2",
  sx,
}: SalaryDisplayProps) {
  const text = formatSalaryRange(min, max, currency);
  if (!text && !fallback) return null;

  return (
    <Typography
      component="span"
      variant={variant}
      color={text ? "text.primary" : "text.secondary"}
      sx={[
        { display: "inline-flex", alignItems: "center", gap: 0.5, fontWeight: text ? 500 : 400 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <PaymentsOutlinedIcon fontSize="inherit" aria-hidden />
      {text ?? fallback}
    </Typography>
  );
}
