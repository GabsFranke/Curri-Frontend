"use client";

import React, { useEffect, useState } from "react";
import { IconButton, Tooltip } from "@mui/material";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import type { FeedItem } from "@/types/jobs.types";
import { useSnackbar } from "@/hooks/useSnackbar";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";

export interface SaveJobButtonProps {
  item: FeedItem;
  /** Persists the bookmark. Reject on failure so the button can roll back. */
  onToggleSave: (item: FeedItem, nextSaved: boolean) => Promise<void>;
}

/**
 * Bookmark toggle for `item.state.savedAt`. Flips immediately (optimistic),
 * then rolls back and shows the error when `onToggleSave` rejects.
 */
export default function SaveJobButton({ item, onToggleSave }: SaveJobButtonProps) {
  const isSaved = item.state.savedAt !== null;
  const { showSnackbar } = useSnackbar();
  const [saved, setSaved] = useState(isSaved);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setSaved(isSaved);
  }, [isSaved]);

  const handleClick = async () => {
    const previous = saved;
    const next = !previous;
    setSaved(next);
    setPending(true);
    try {
      await onToggleSave(item, next);
    } catch (error) {
      setSaved(previous);
      showSnackbar(
        getJobsErrorMessage(error, next ? "Could not save this job." : "Could not remove this saved job."),
        "error"
      );
    } finally {
      setPending(false);
    }
  };

  const label = saved ? "Remove from saved jobs" : "Save job";

  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          size="small"
          onClick={handleClick}
          disabled={pending}
          aria-label={label}
          aria-pressed={saved}
          color={saved ? "primary" : "default"}
        >
          {saved ? <BookmarkIcon fontSize="small" /> : <BookmarkBorderIcon fontSize="small" />}
        </IconButton>
      </span>
    </Tooltip>
  );
}
