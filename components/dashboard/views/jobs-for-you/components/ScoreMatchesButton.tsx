"use client";

import React, { useId } from "react";
import { Button, CircularProgress, Typography } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";

export interface ScoreMatchesButtonProps {
  /** Opens the Score dialog (which jobs, and the estimate). */
  onClick: () => void;
  /** A scoring run is being queued. */
  busy?: boolean;
  disabled?: boolean;
  /** Receives the button, e.g. to move focus to it. */
  buttonRef?: React.Ref<HTMLButtonElement>;
  /** Free scores left: "12 free scores left" shows before the button while any are. */
  freeScoresLeft?: number;
}

/** "Free scores" with its count: "1 free score left", "12 free scores left". */
export const freeScoresLeftLabel = (count: number) => `${count} free ${count === 1 ? "score" : "scores"} left`;

/**
 * "Score jobs": the results toolbar's way to the Score dialog, after the
 * free scores left, which also describe the button.
 */
export default function ScoreMatchesButton({
  onClick,
  busy = false,
  disabled = false,
  buttonRef,
  freeScoresLeft = 0,
}: ScoreMatchesButtonProps) {
  const captionId = useId();
  const free = freeScoresLeft > 0;
  return (
    <>
      {free && (
        <Typography id={captionId} variant="body2" sx={{ color: "text.secondary" }}>
          {freeScoresLeftLabel(freeScoresLeft)}
        </Typography>
      )}
      <Button
        ref={buttonRef}
        variant="contained"
        onClick={onClick}
        disabled={disabled || busy}
        startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <InsightsIcon />}
        aria-haspopup="dialog"
        aria-describedby={free ? captionId : undefined}
      >
        Score jobs
      </Button>
    </>
  );
}
