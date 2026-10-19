"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCount } from "@/components/jobs/BoardStatsLine";

/** The most latest jobs the public board lists at once (the backend's `BOARD_BASE_MAX_ROWS`). */
export const BOARD_NEWEST_JOBS = 2000;

/**
 * The count of a board list cut to its newest jobs (`baseCapped`), so it
 * never reads as the whole board: "Newest 1,987 jobs", or with filters "45
 * of the newest 2,000 jobs".
 */
export function cappedTotalLabel(total: number, filtered: boolean): string {
  return filtered
    ? `${formatCount(total)} of the newest ${formatCount(BOARD_NEWEST_JOBS)} jobs`
    : `Newest ${formatCount(total)} ${total === 1 ? "job" : "jobs"}`;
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
      <Typography variant="body2" color="text.secondary" component="p">
        <Box component="span" aria-live="polite" sx={{ fontWeight: 500 }}>
          {total === null ? "Loading jobs..." : (totalLabel ?? `${total} ${total === 1 ? "job" : "jobs"}`)}
        </Box>
      </Typography>
      {scoreAction && <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>{scoreAction}</Box>}
    </Box>
  );
}
