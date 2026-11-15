"use client";

import { Tooltip, Typography } from "@mui/material";
import type { TypographyProps } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import { formatSalaryRange } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { SalaryPeriod } from "@/types/jobs.types";

export interface SalaryDisplayProps {
  /** Annual minimum (`JobListing.salaryMin`). */
  min?: number;
  /** Annual maximum (`JobListing.salaryMax`). */
  max?: number;
  /** ISO 4217 code, defaults to USD. */
  currency?: string;
  /** The period as posted (`JobListing.salaryPeriod`); the amounts are shown per it. Null reads as yearly. */
  period?: SalaryPeriod | null;
  /** Tooltip and accessible description of the salary, e.g. its yearly USD estimate; makes it focusable. */
  hint?: string | null;
  /** Text shown when no salary is known; without it the component renders nothing. */
  fallback?: string;
  /** Shows the money icon before the amounts (default); the job card leaves it out (plain text). */
  icon?: boolean;
  variant?: TypographyProps["variant"];
  sx?: SxProps<Theme>;
}

/**
 * A salary as posted, in compact notation: "$120K - $150K/yr", "PLN 120 -
 * 180/hour". With a `hint`, the salary is focusable and shows it as a tooltip.
 */
export default function SalaryDisplay({
  min,
  max,
  currency,
  period,
  hint,
  fallback,
  icon = true,
  variant = "body2",
  sx,
}: SalaryDisplayProps) {
  const jobsText = useJobsText();
  const text = formatSalaryRange(min, max, currency, period, jobsText);
  if (!text && !fallback) return null;

  const salary = (
    <Typography
      component="span"
      variant={variant}
      tabIndex={text && hint ? 0 : undefined}
      sx={[
        {
          color: text ? "text.primary" : "text.secondary",
          display: "inline-flex",
          alignItems: "center",
          gap: 0.5,
          fontWeight: text ? 500 : 400,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {icon && <PaymentsOutlinedIcon fontSize="inherit" aria-hidden />}
      {text ?? fallback}
    </Typography>
  );

  return text && hint ? (
    <Tooltip title={hint} describeChild arrow>
      {salary}
    </Tooltip>
  ) : (
    salary
  );
}
