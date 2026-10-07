"use client";

import React from "react";
import { Box, LinearProgress, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { toMatchTier } from "@/lib/jobs/jobUtils";
import { MATCH_TIER_META } from "./MatchBadge";

export interface SkillProgressBarProps {
  /** Number of required skills the candidate has. */
  matched: number;
  /** Number of required skills in the posting. */
  total: number;
  /** Noun shown after the count, e.g. "12/14 skills". */
  label?: string;
  sx?: SxProps<Theme>;
}

/**
 * "12/14 skills" caption with a determinate bar. The bar colour follows the
 * match tiers of the coverage percentage; the count is always shown as text.
 */
export default function SkillProgressBar({
  matched,
  total,
  label = "skills",
  sx,
}: SkillProgressBarProps) {
  const sxList = Array.isArray(sx) ? sx : [sx];

  if (total <= 0) {
    return (
      <Typography variant="caption" color="text.secondary" component="p" sx={sxList}>
        No {label} listed
      </Typography>
    );
  }

  const have = Math.min(Math.max(0, matched), total);
  const percent = Math.round((have / total) * 100);
  const { color } = MATCH_TIER_META[toMatchTier(percent)];

  return (
    <Box sx={sxList}>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5, gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>
          {`${have}/${total} ${label}`}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {percent}%
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={percent}
        color={color}
        aria-label={label}
        aria-valuetext={`${have} of ${total} ${label} matched`}
        sx={{ height: 6, borderRadius: 3 }}
      />
    </Box>
  );
}
