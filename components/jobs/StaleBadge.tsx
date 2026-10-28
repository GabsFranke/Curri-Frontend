"use client";

import React from "react";
import { Chip, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import { useHydrated } from "@/hooks/useHydrated";

export interface StaleBadgeProps {
  /** ISO 8601 posting date (`JobListing.postedDate`), '' when unknown. */
  postedDate: string;
  /** When a provider last returned the posting (`FeedItem.providerLastSeenAt`). */
  providerLastSeenAt?: string;
  /** When the listing expires (`JobListing.expiresAt`); named in the tooltip once it has passed. */
  expiresAt?: string | null;
  sx?: SxProps<Theme>;
}

function formatDate(iso: string | undefined, timeZone?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone });
}

/**
 * Tooltip text: why the posting may be closed, from its expiry (once
 * passed), posted date and last provider sighting.
 */
function getStaleTooltip(
  postedDate: string,
  providerLastSeenAt?: string,
  expiresAt?: string | null,
  timeZone?: string,
  now: number | null = null
): string {
  const posted = formatDate(postedDate, timeZone);
  const lastSeen = formatDate(providerLastSeenAt, timeZone);
  const expiry = expiresAt ? new Date(expiresAt).getTime() : Number.NaN;
  const expired =
    now !== null && !Number.isNaN(expiry) && expiry <= now ? formatDate(expiresAt ?? undefined, timeZone) : null;
  return [
    "This job may no longer accept applications.",
    expired && `The listing expired on ${expired}.`,
    posted ? `Posted ${posted}.` : "Posting date unknown.",
    lastSeen && `Last returned by a job source on ${lastSeen}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * "May be closed" chip for a stale posting (D12: posted more than 90 days ago,
 * not returned by any provider for 14 days, or past its expiry date). The
 * label carries the meaning, so colour is never the only signal. The chip is
 * focusable so keyboard users reach the tooltip; the tooltip text is its
 * accessible description.
 */
export default function StaleBadge({ postedDate, providerLastSeenAt, expiresAt, sx }: StaleBadgeProps) {
  // The server's time zone and clock are not the browser's: until hydrated,
  // dates show in UTC and the expiry clause is left out.
  const hydrated = useHydrated();
  const timeZone = hydrated ? undefined : "UTC";
  const tooltip = getStaleTooltip(postedDate, providerLastSeenAt, expiresAt, timeZone, hydrated ? Date.now() : null);
  return (
    <Tooltip title={tooltip} describeChild arrow>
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
