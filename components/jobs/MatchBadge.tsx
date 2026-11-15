"use client";

import { Chip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { MatchTier } from "@/types/jobs.types";
import { toMatchTier } from "@/lib/jobs/jobUtils";
import { englishText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";

/** English label and theme colour of each match tier (strong >= 80, moderate >= 60, weak < 60). */
export const MATCH_TIER_META: Record<
  MatchTier,
  { label: string; color: "success" | "warning" | "error" }
> = {
  strong: { label: englishText.t("matchTier.strong"), color: "success" },
  moderate: { label: englishText.t("matchTier.moderate"), color: "warning" },
  weak: { label: englishText.t("matchTier.weak"), color: "error" },
};

export interface MatchBadgeProps {
  /** Overall match score 0-100; rounded and clamped before the tier is derived. */
  score: number;
  size?: "small" | "medium";
  sx?: SxProps<Theme>;
}

/**
 * Match score chip, e.g. "85% Strong match". The tier comes from `toMatchTier`,
 * and the visible text always carries the percentage and the tier label, so
 * colour is never the only signal.
 */
export default function MatchBadge({ score, size = "medium", sx }: MatchBadgeProps) {
  const value = Math.min(100, Math.max(0, Math.round(score)));
  const tier = toMatchTier(value);
  const { t } = useJobsText();
  const { color } = MATCH_TIER_META[tier];

  return (
    <Chip
      size={size}
      color={color}
      label={t("matchBadge", { score: value, tier: t(`matchTier.${tier}`) })}
      data-tier={tier}
      sx={[{ fontWeight: 600 }, ...(Array.isArray(sx) ? sx : [sx])]}
    />
  );
}
