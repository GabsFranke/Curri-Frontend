"use client";

import React from "react";
import { Chip, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { getAgeBucket } from "@/lib/jobs/jobUtils";

export interface AgeBadgeProps {
  /** ISO 8601 posting date (`JobListing.postedDate`). */
  postedDate: string;
  /** Reference time, defaults to now. Pass a fixed value for deterministic rendering. */
  now?: Date;
  sx?: SxProps<Theme>;
}

/**
 * A chip with a tooltip is focusable, so keyboard users reach the tooltip,
 * and sits above a card's stretched title link, so it receives hover.
 */
const tooltipChipSx = { position: "relative", zIndex: 1 } as const;

/**
 * Posting age chip, e.g. "3d ago" or "Today" (D6), with the full posted date
 * in its tooltip (the chip's accessible description): green under 7 days,
 * amber 7 to 20 days, red 21 days or more (`getAgeBucket`). Renders nothing
 * for an invalid date.
 */
export default function AgeBadge({ postedDate, now, sx }: AgeBadgeProps) {
  const bucket = getAgeBucket(postedDate, now);
  if (!bucket) return null;

  const posted = new Date(postedDate).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  return (
    <Tooltip title={posted} describeChild arrow>
      <Chip
        size="small"
        variant="outlined"
        color={bucket.color}
        icon={<AccessTimeIcon />}
        label={<time dateTime={postedDate}>{bucket.label}</time>}
        tabIndex={0}
        data-age={bucket.color}
        sx={[tooltipChipSx, ...(Array.isArray(sx) ? sx : [sx])]}
      />
    </Tooltip>
  );
}
