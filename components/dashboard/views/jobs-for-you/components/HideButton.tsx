"use client";

import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { JobListing } from "@/types/jobs.types";

export interface HideButtonProps {
  job: JobListing;
  /**
   * Optimistic "Not interested" handler. It removes the card, calls the hide
   * API and offers the undo toast (which calls `unhideJob`). The undo toast
   * lives in the view, because this button unmounts with the removed card.
   */
  onHide: (job: JobListing) => void;
}

/** "Not interested" icon button: permanently hides the job from later searches. */
export default function HideButton({ job, onHide }: HideButtonProps) {
  return (
    <Tooltip title="Not interested">
      <IconButton size="small" onClick={() => onHide(job)} aria-label="Not interested">
        <VisibilityOffOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
