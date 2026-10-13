"use client";

import React from "react";
import { Box, Card, CardContent, Skeleton } from "@mui/material";
import type { Breakpoint, SxProps, Theme } from "@mui/material/styles";

export interface JobCardGridProps {
  /** Usually `JobCard` elements; each child is wrapped in a list item. */
  children?: React.ReactNode;
  /** Replaces the children with skeleton cards and marks the list busy. */
  loading?: boolean;
  /** Number of skeleton cards while loading, defaults to 6. */
  skeletonCount?: number;
  /** Columns per breakpoint, defaults to one column, two from `lg`. */
  columns?: Partial<Record<Breakpoint, number>>;
  /** Accessible name of the list, defaults to "Jobs". */
  "aria-label"?: string;
  sx?: SxProps<Theme>;
}

const DEFAULT_COLUMNS: Partial<Record<Breakpoint, number>> = { xs: 1, lg: 2 };

function JobCardSkeleton() {
  return (
    <Card variant="outlined" aria-hidden sx={{ height: "100%" }}>
      <CardContent>
        <Skeleton variant="text" width="70%" height={28} />
        <Skeleton variant="text" width="45%" />
        <Box sx={{ display: "flex", gap: 1, my: 1 }}>
          <Skeleton variant="rounded" width={96} height={24} />
          <Skeleton variant="rounded" width={72} height={24} />
        </Box>
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton variant="text" width="80%" />
      </CardContent>
    </Card>
  );
}

/** Responsive list of job cards: one column on mobile, more on wide screens. */
export default function JobCardGrid({
  children,
  loading = false,
  skeletonCount = 6,
  columns = DEFAULT_COLUMNS,
  "aria-label": ariaLabel = "Jobs",
  sx,
}: JobCardGridProps) {
  const gridTemplateColumns = Object.fromEntries(
    Object.entries(columns).map(([breakpoint, count]) => [
      breakpoint,
      `repeat(${count}, minmax(0, 1fr))`,
    ])
  );

  const items = loading
    ? Array.from({ length: skeletonCount }, (_, index) => (
        <li key={`skeleton-${index}`}>
          <JobCardSkeleton />
        </li>
      ))
    : React.Children.map(children, (child) =>
        child === null || child === undefined || typeof child === "boolean" ? null : (
          <li>{child}</li>
        )
      );

  return (
    <Box
      component="ul"
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      sx={[
        { listStyle: "none", p: 0, m: 0, display: "grid", gap: 2, gridTemplateColumns },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {items}
    </Box>
  );
}
