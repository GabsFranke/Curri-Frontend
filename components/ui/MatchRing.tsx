"use client";

import Box from "@mui/material/Box";
import { useTheme, type Theme } from "@mui/material/styles";
import { MATCH_TIER_THRESHOLDS } from "@/lib/jobs/jobUtils";

export type MatchTier = "Strong" | "Good" | "Stretch";

/** The filter's and the backend's tiers: Strong from 80, Good from 60, Stretch below. */
export const getMatchTier = (score: number): MatchTier =>
  score >= MATCH_TIER_THRESHOLDS.strong ? "Strong" : score >= MATCH_TIER_THRESHOLDS.moderate ? "Good" : "Stretch";

const TIER_LABEL: Record<MatchTier, string> = {
  Strong: "Strong match",
  Good: "Good match",
  Stretch: "Stretch",
};

const tierColor = (tier: MatchTier, theme: Theme) =>
  tier === "Strong"
    ? theme.palette.success.main
    : tier === "Good"
      ? theme.palette.warning.main
      : theme.palette.text.secondary;

const RADIUS = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export interface MatchRingProps {
  /** Match score from 0 to 100. */
  score: number;
}

/** A job's match score: a ring filled to the score, the number, and Strong match, Good match or Stretch. */
export default function MatchRing({ score }: MatchRingProps) {
  const theme = useTheme();
  const value = Math.round(Math.min(100, Math.max(0, score)));
  const tier = getMatchTier(value);
  const label = TIER_LABEL[tier];

  return (
    <Box
      role="img"
      aria-label={`${value}% ${label}`}
      data-tier={tier}
      sx={{ display: "flex", flexDirection: "column", alignItems: "center", width: 62, flex: "none" }}
    >
      <Box sx={{ position: "relative", width: 44, height: 44 }}>
        <svg viewBox="0 0 44 44" width={44} height={44} aria-hidden style={{ transform: "rotate(-90deg)" }}>
          <circle cx={22} cy={22} r={RADIUS} fill="none" strokeWidth={4} stroke={theme.palette.divider} />
          <circle
            cx={22}
            cy={22}
            r={RADIUS}
            fill="none"
            strokeWidth={4}
            strokeLinecap="round"
            stroke={tierColor(tier, theme)}
            strokeDasharray={`${((CIRCUMFERENCE * value) / 100).toFixed(1)} ${CIRCUMFERENCE.toFixed(1)}`}
          />
        </svg>
        <Box
          component="span"
          aria-hidden
          sx={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            typography: "caption",
            fontFamily: theme.tokens.font.mono,
            fontWeight: 600,
          }}
        >
          {value}
        </Box>
      </Box>
      <Box
        component="span"
        aria-hidden
        sx={{ mt: 0.5, color: "text.secondary", typography: "caption", fontSize: theme.typography.pxToRem(10.5), whiteSpace: "nowrap" }}
      >
        {label}
      </Box>
    </Box>
  );
}
