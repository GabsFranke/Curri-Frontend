"use client";

import React from "react";
import { Chip } from "@mui/material";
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
 * Posting age chip, e.g. "Posted 3d ago": green under 7 days, amber 7 to 20
 * days, red 21 days or more (`getAgeBucket`). Renders nothing for an invalid date.
 */
export default function AgeBadge({ postedDate, now, sx }: AgeBadgeProps) {
  const bucket = getAgeBucket(postedDate, now);
  if (!bucket) return null;

  const text = bucket.label === "Today" ? "Posted today" : `Posted ${bucket.label}`;

  return (
    <Chip
      size="small"
      variant="outlined"
      color={bucket.color}
      icon={<AccessTimeIcon />}
      label={<time dateTime={postedDate}>{text}</time>}
      title={new Date(postedDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })}
      data-age={bucket.color}
      sx={Array.isArray(sx) ? sx : [sx]}
    />
  );
}
