"use client";

import React from "react";
import NextLink from "next/link";
import { Box, Button, Chip, CircularProgress, Tooltip, Typography } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";
import ScheduleIcon from "@mui/icons-material/Schedule";
import type { FeedItem } from "@/types/jobs.types";
import type { CardScoreError } from "../hooks/useCardScoring";
import { BILLING_PATH } from "./InsufficientFundsAlert";

export const CARD_SCORE_TOOLTIP = "Score this job, usually 1 to 2 cents";

/** A job's own Score (no dialog) and its state, for its card and its drawer. */
export interface CardScoring {
  onScore: (item: FeedItem) => void;
  /** The request is on its way. */
  requesting?: boolean;
  /** The 1-based place of the job's run among the waiting runs of its lane, when known. */
  queuePosition?: number | null;
  /** Why the last try did not queue the job. */
  error?: CardScoreError | null;
}

export interface CardScoreButtonProps extends CardScoring {
  item: FeedItem;
}

/**
 * The job's place in the scoring queue, from the feed's `scoring`: "Queued"
 * (with its place in line when known) or "Scoring..." with a small spinner.
 * Otherwise, for an unscored job, a small "Score" (its tooltip gives the
 * usual cost) that queues it at once; nothing for a scored job, which is
 * scored again from Re-score.
 */
export function CardScoreState({ item, onScore, requesting = false, queuePosition = null }: CardScoreButtonProps) {
  if (item.scoring === "scoring") {
    return (
      <Box
        role="status"
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, px: 0.5, color: "text.secondary" }}
      >
        <CircularProgress size={14} color="inherit" aria-hidden />
        <Typography variant="body2" component="span">
          Scoring...
        </Typography>
      </Box>
    );
  }
  if (item.scoring === "queued") {
    const label = queuePosition ? `Queued #${queuePosition}` : "Queued";
    const chip = (
      <Chip
        size="small"
        variant="outlined"
        icon={<ScheduleIcon />}
        label={label}
        tabIndex={queuePosition ? 0 : undefined}
        sx={{ color: "text.secondary" }}
      />
    );
    return queuePosition ? (
      <Tooltip title={`Number ${queuePosition} in line to be scored`} describeChild arrow>
        {chip}
      </Tooltip>
    ) : (
      chip
    );
  }
  if (item.match) return null;
  return (
    // The cost describes the button; no tooltip while its request runs (it is disabled then).
    <Tooltip title={requesting ? "" : CARD_SCORE_TOOLTIP} describeChild>
      <Button
        size="small"
        variant="text"
        onClick={() => onScore(item)}
        disabled={requesting}
        startIcon={requesting ? <CircularProgress size={14} color="inherit" /> : <InsightsIcon fontSize="small" />}
      >
        Score
      </Button>
    </Tooltip>
  );
}

/** Why a job's own Score failed, under its action row: "Not enough balance." with Add balance, and the like. */
export function CardScoreErrorLine({ error }: { error: CardScoreError }) {
  return (
    <Box
      role="alert"
      sx={{ width: "100%", display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, color: "error.main" }}
    >
      <Typography variant="body2" component="span">
        {error.message}
      </Typography>
      {error.addBalance && (
        <Button component={NextLink} href={BILLING_PATH} size="small" sx={{ minWidth: 0 }}>
          Add balance
        </Button>
      )}
    </Box>
  );
}
