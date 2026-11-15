"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button, Tooltip } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { isHttpUrl } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";

export interface ApplyButtonProps {
  item: FeedItem;
  /** The posting opened for a job not applied to yet: the caller shows its "Did you apply?" panel (`ApplyPanel`). */
  onApply?: (item: FeedItem) => void;
  /** This job's panel is open; when it closes with focus in it, focus comes back to Apply. */
  panelOpen?: boolean;
  /** "contained" where Apply is the primary action (the drawer); text by default (cards). */
  variant?: "text" | "contained";
}

/**
 * Opens the posting in a new tab and, unless the job is already applied to,
 * asks the caller to show the "Did you apply?" panel.
 * Only http(s) links are opened; the URL comes from a third-party provider.
 * `window.open` runs synchronously in the click handler so popup blockers allow it.
 */
export default function ApplyButton({ item, onApply, panelOpen = false, variant = "text" }: ApplyButtonProps) {
  const t = useTranslations("jobsForYou");
  const { job } = item;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(panelOpen);
  const canApply = isHttpUrl(job.url);

  // A closed panel leaves focus on the page body (its controls are gone):
  // it comes back here, but not when the user already moved it elsewhere.
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = panelOpen;
    const active = document.activeElement;
    if (wasOpen && !panelOpen && (!active || active === document.body)) buttonRef.current?.focus();
  }, [panelOpen]);

  const handleClick = () => {
    if (!canApply) return;
    window.open(job.url, "_blank", "noopener,noreferrer");
    if (item.state.appliedAt === null) onApply?.(item);
  };

  return (
    <Tooltip title={canApply ? t("applyButton.open") : t("applyButton.noLink")}>
      <span>
        <Button
          ref={buttonRef}
          size="small"
          variant={variant}
          endIcon={<OpenInNewIcon fontSize="small" />}
          onClick={handleClick}
          disabled={!canApply}
        >
          {t("applyButton.apply")}
        </Button>
      </span>
    </Tooltip>
  );
}
