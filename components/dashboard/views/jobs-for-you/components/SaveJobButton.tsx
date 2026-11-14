"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconButton, Tooltip } from "@mui/material";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import type { FeedItem } from "@/types/jobs.types";
import { useSnackbar } from "@/hooks/useSnackbar";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";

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
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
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
        getJobsErrorMessage(error, next ? t("saveJobButton.saveFailed") : t("saveJobButton.removeFailed"), text),
        "error"
      );
    } finally {
      setPending(false);
    }
  };

  const label = saved ? t("saveJobButton.remove") : t("saveJobButton.save");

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
