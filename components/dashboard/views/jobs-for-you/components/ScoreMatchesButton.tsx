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
}

/** "Score jobs": the results toolbar's way to the Score dialog. */
export default function ScoreMatchesButton({ onClick, busy = false, disabled = false }: ScoreMatchesButtonProps) {
  return (
    <Button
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
