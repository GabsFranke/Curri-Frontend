"use client";

import { IconButton, Tooltip } from "@mui/material";
import { useTranslations } from "next-intl";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import type { FeedItem } from "@/types/jobs.types";

export interface UnhideButtonProps {
  item: FeedItem;
  /** Optimistic handler that clears `hiddenAt`, so the job returns to the feed. */
  onUnhide: (item: FeedItem) => void;
}

/** "Unhide" icon button shown on hidden jobs (Hidden view). */
export default function UnhideButton({ item, onUnhide }: UnhideButtonProps) {
  const t = useTranslations("jobsForYou");
  return (
    <Tooltip title={t("unhideButton.label")}>
      <IconButton size="small" onClick={() => onUnhide(item)} aria-label={t("unhideButton.label")}>
        <VisibilityOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
