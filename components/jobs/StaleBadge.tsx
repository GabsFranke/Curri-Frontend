"use client";

import React from "react";
import { Chip, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";

export interface StaleBadgeProps {
  /** ISO 8601 posting date (`JobListing.postedDate`), '' when unknown. */
  postedDate: string;
  /** When a provider last returned the posting (`FeedItem.providerLastSeenAt`). */
  providerLastSeenAt?: string;
  sx?: SxProps<Theme>;
}

function formatDate(iso: string | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** Tooltip text: why the posting may be closed, from its posted date and last provider sighting. */
function getStaleTooltip(postedDate: string, providerLastSeenAt?: string): string {
  const posted = formatDate(postedDate);
  const lastSeen = formatDate(providerLastSeenAt);
  return [
    "This job may no longer accept applications.",
    posted ? `Posted ${posted}.` : "Posting date unknown.",
    lastSeen && `Last returned by a job source on ${lastSeen}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * "May be closed" chip for a stale posting (D12: posted more than 30 days ago,
 * or not returned by any provider for 14 days). The label carries the meaning,
 * so colour is never the only signal. The chip is focusable so keyboard users
 * reach the tooltip; the tooltip text is its accessible description.
 */
export default function StaleBadge({ postedDate, providerLastSeenAt, sx }: StaleBadgeProps) {
  return (
    <Tooltip title={getStaleTooltip(postedDate, providerLastSeenAt)} describeChild arrow>
      <Chip
        size="small"
        variant="outlined"
        color="warning"
        icon={<EventBusyOutlinedIcon />}
        label="May be closed"
        tabIndex={0}
        data-stale
        sx={Array.isArray(sx) ? sx : [sx]}
      />
    </Tooltip>
  );
}
