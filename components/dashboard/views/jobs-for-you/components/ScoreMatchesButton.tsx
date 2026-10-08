"use client";

import React from "react";
import { Button, CircularProgress } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";

export interface ScoreMatchesButtonProps {
  /** Jobs on the current page to score: no match yet, or `scoreOutdated`. */
  unscoredCount: number;
  /** All jobs on the current page (re-score target when everything is scored). */
  pageCount: number;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
}

const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;

/**
 * "Score N jobs" for the page's unscored or outdated jobs, or "Re-score N jobs"
 * when every score on the page is current.
 */
export default function ScoreMatchesButton({
  unscoredCount,
  pageCount,
  onClick,
  busy = false,
  disabled = false,
}: ScoreMatchesButtonProps) {
  const label =
    unscoredCount > 0 ? `Score ${jobsLabel(unscoredCount)}` : `Re-score ${jobsLabel(pageCount)}`;

  return (
    <Button
      variant="contained"
      onClick={onClick}
      disabled={disabled || busy || pageCount === 0}
      startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <InsightsIcon />}
    >
      {label}
    </Button>
  );
}
