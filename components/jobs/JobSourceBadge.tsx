"use client";

import React from "react";
import { Chip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";

const SOURCE_LABELS: Record<string, string> = {
  jsearch: "JSearch",
  fixture: "Fixture",
};

/** Display name of a provider id: known ids keep their brand casing, others are title cased. */
export function formatSourceName(source: string): string {
  const known = SOURCE_LABELS[source.toLowerCase()];
  if (known) return known;
  const words = source.split(/[-_\s]+/).filter(Boolean);
  return words.length
    ? words.map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")
    : source;
}

export interface JobSourceBadgeProps {
  /** Primary provider id (`JobListing.source`). */
  source: string;
  /** All providers the listing was merged from (`JobListing.sourceTags`). */
  sourceTags?: string[];
  sx?: SxProps<Theme>;
}

/** "via JSearch" chip; merged listings show "+N" and list every source in the tooltip. */
export default function JobSourceBadge({ source, sourceTags, sx }: JobSourceBadgeProps) {
  const others = Array.from(new Set(sourceTags ?? [])).filter((tag) => tag !== source);
  const names = [source, ...others].map(formatSourceName);
  const label = `via ${names[0]}${others.length ? ` +${others.length}` : ""}`;

  return (
    <Chip
      size="small"
      variant="outlined"
      label={label}
      title={`Source: ${names.join(", ")}`}
      sx={[{ color: "text.secondary" }, ...(Array.isArray(sx) ? sx : [sx])]}
    />
  );
}
