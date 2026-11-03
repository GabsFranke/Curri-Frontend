"use client";

import React from "react";
import { Chip } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { JobState } from "@/types/jobs.types";

export interface JobStateChipsProps {
  /** The user's state for the posting (`FeedItem.state`). */
  state: JobState;
}

/**
 * Small chips for the user's Saved, Applied, Hidden and Tailored state of a
 * posting. Each chip has a text label and an icon, so colour is never the only
 * signal. Renders the chips without a wrapper, so they join the caller's chip
 * row (the `JobCard` `stateChips` slot or the detail drawer), and nothing when
 * no state is set.
 */
export default function JobStateChips({ state }: JobStateChipsProps) {
  const saved = state.savedAt !== null;
  const applied = state.appliedAt !== null;
  const hidden = state.hiddenAt !== null;
  const tailored = state.tailoredCvId !== null;
  if (!saved && !applied && !hidden && !tailored) return null;

  return (
    <>
      {saved && (
        <Chip size="small" variant="outlined" color="primary" icon={<BookmarkIcon />} label="Saved" />
      )}
      {applied && (
        <Chip
          size="small"
          variant="outlined"
          color="success"
          icon={<CheckCircleOutlineIcon />}
          label="Applied"
        />
      )}
      {tailored && (
        <Chip
          size="small"
          variant="outlined"
          icon={<AutoAwesomeOutlinedIcon />}
          label="Tailored"
          sx={{ bgcolor: "primary.soft", borderColor: "primary.line", color: "text.primary" }}
        />
      )}
      {hidden && (
        <Chip
          size="small"
          variant="outlined"
          icon={<VisibilityOffOutlinedIcon />}
          label="Hidden"
          sx={{ color: "text.secondary" }}
        />
      )}
    </>
  );
}
