"use client";

import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import type { FeedItem } from "@/types/jobs.types";

export interface UnhideButtonProps {
  item: FeedItem;
  /** Optimistic handler that clears `hiddenAt`, so the job returns to the feed. */
  onUnhide: (item: FeedItem) => void;
}

/** "Unhide" icon button shown on hidden jobs (Hidden view). */
export default function UnhideButton({ item, onUnhide }: UnhideButtonProps) {
  return (
    <Tooltip title="Unhide">
      <IconButton size="small" onClick={() => onUnhide(item)} aria-label="Unhide">
        <VisibilityOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
