"use client";

import React from "react";
import { Button, CircularProgress } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";

export interface ScoreMatchesButtonProps {
  /** Opens the Score dialog (which jobs, and the estimate). */
  onClick: () => void;
  /** A scoring run is being queued. */
  busy?: boolean;
  disabled?: boolean;
  /** Receives the button, e.g. to move focus to it. */
  buttonRef?: React.Ref<HTMLButtonElement>;
}

/** "Score jobs": the results toolbar's way to the Score dialog. */
export default function ScoreMatchesButton({ onClick, busy = false, disabled = false, buttonRef }: ScoreMatchesButtonProps) {
  return (
    <Button
      ref={buttonRef}
      variant="contained"
      onClick={onClick}
      disabled={disabled || busy}
      startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <InsightsIcon />}
      aria-haspopup="dialog"
    >
      Score jobs
    </Button>
  );
}
