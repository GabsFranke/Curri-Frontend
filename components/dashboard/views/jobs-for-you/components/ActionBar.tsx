"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { englishJobsT, type JobsT } from "../jobsT";

/** The cap of the board's latest jobs (the backend's `BOARD_BASE_MAX_ROWS`): only for a backend without `baseTotal`. */
export const BOARD_BASE_CAP = 2000;

/**
 * The count of a board list cut to its newest jobs (`baseCapped`), so it
 * never reads as the whole board: "Newest 1,987 jobs", or with filters "45
 * of the newest 1,987 jobs". `baseTotal` is the size of the cut list (the
 * feed's `baseTotal`); without it, the unfiltered count names `total` and
 * the filtered one the 2,000 cap.
 */
export function cappedTotalLabel(total: number, filtered: boolean, baseTotal?: number, t: JobsT = englishJobsT): string {
  if (filtered) return t("actionBar.cappedFiltered", { total, newest: baseTotal ?? BOARD_BASE_CAP });
  return t("actionBar.cappedNewest", { count: baseTotal ?? total });
}

export interface ActionBarProps {
  /** Jobs in the current view and filters; null while unknown. */
  total: number | null;
  /** Says the count instead of "71 jobs" (e.g. "Newest 2,000 jobs"); used once `total` is known. */
  totalLabel?: string;
  /** Usually the `ScoreMatchesButton`. */
  scoreAction?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * Results header (D3, A7): "71 jobs" (or `totalLabel`) on the left and the
 * score action on the right. The search runs from the search bar, which
 * also says when it last ran.
 */
export default function ActionBar({ total, totalLabel, scoreAction, sx }: ActionBarProps) {
  const t = useTranslations("jobsForYou");
  return (
    <Box
      sx={[
        {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Typography variant="body2" component="p" sx={{ color: "text.secondary" }}>
        <Box component="span" aria-live="polite" sx={{ fontWeight: 500 }}>
          {total === null ? t("actionBar.loading") : (totalLabel ?? t("actionBar.jobCount", { count: total }))}
        </Box>
      </Typography>
      {scoreAction && <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>{scoreAction}</Box>}
    </Box>
  );
}
