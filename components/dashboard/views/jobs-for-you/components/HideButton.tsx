"use client";

import { IconButton, Tooltip } from "@mui/material";
import { useTranslations } from "next-intl";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { FeedItem } from "@/types/jobs.types";

export interface HideButtonProps {
  item: FeedItem;
  /**
   * Optimistic "Not interested" handler. It removes the card, calls the hide
   * API and offers the undo toast. The undo toast lives in the view, because
   * this button unmounts with the removed card.
   */
  onHide: (item: FeedItem) => void;
}

/** "Not interested" icon button: moves the job to the Hidden view. */
export default function HideButton({ item, onHide }: HideButtonProps) {
  const t = useTranslations("jobsForYou");
  return (
    <Tooltip title={t("hideButton.label")}>
      <IconButton size="small" onClick={() => onHide(item)} aria-label={t("hideButton.label")}>
        <VisibilityOffOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
