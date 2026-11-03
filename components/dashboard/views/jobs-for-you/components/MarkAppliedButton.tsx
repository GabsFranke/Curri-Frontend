"use client";

import React, { useEffect, useRef } from "react";
import { IconButton, Tooltip } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import type { FeedItem } from "@/types/jobs.types";

export interface MarkAppliedButtonProps {
  item: FeedItem;
  /** A job not applied to yet: the caller shows its "Did you apply?" panel (`ApplyPanel`), with no posting opened. */
  onMarkApplied: (item: FeedItem) => void;
  /** An applied job: optimistic "Mark as not applied" (the caller says when it fails). */
  onUnmarkApplied: (item: FeedItem) => void;
  /** The panel this button opened is open; when it closes with focus in it, focus comes back here. */
  panelOpen?: boolean;
}

export const MARK_APPLIED_LABEL = "Mark as applied";
export const MARK_NOT_APPLIED_LABEL = "Mark as not applied";

/**
 * "Mark as applied" for a job applied to elsewhere, or after its "Did you
 * apply?" was closed: it shows that panel without opening the posting, so
 * the CV it went with can still be recorded. On an applied job it is "Mark
 * as not applied", which moves the job back to All.
 */
export default function MarkAppliedButton({
  item,
  onMarkApplied,
  onUnmarkApplied,
  panelOpen = false,
}: MarkAppliedButtonProps) {
  const applied = item.state.appliedAt !== null;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(panelOpen);

  // A closed panel leaves focus on the page body (its controls are gone):
  // it comes back here, but not when the user already moved it elsewhere.
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = panelOpen;
    const active = document.activeElement;
    if (wasOpen && !panelOpen && (!active || active === document.body)) buttonRef.current?.focus();
  }, [panelOpen]);

  const label = applied ? MARK_NOT_APPLIED_LABEL : MARK_APPLIED_LABEL;

  return (
    <Tooltip title={label}>
      <IconButton
        ref={buttonRef}
        size="small"
        onClick={() => (applied ? onUnmarkApplied(item) : onMarkApplied(item))}
        aria-label={label}
        color={applied ? "success" : "default"}
      >
        {applied ? <CheckCircleIcon fontSize="small" /> : <CheckCircleOutlineIcon fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}
