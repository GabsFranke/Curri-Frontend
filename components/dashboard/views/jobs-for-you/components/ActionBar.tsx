"use client";

import React, { useEffect, useState } from "react";
import { Box, Button, CircularProgress, MenuItem, TextField, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import RefreshIcon from "@mui/icons-material/Refresh";
import { formatUpdatedAgo } from "@/lib/jobs/jobUtils";
import type { FeedAge, FeedSort } from "@/types/jobs.types";

export const SORT_OPTIONS: Array<{ value: FeedSort; label: string }> = [
  { value: "found", label: "Newest found" },
  { value: "posted", label: "Newest posted" },
  { value: "match", label: "Best match" },
  { value: "relevance", label: "Relevance of latest search" },
];

export const AGE_OPTIONS: Array<{ value: FeedAge; label: string }> = [
  { value: "default", label: "Posted in the last 60 days" },
  { value: "fresh", label: "Hide possibly closed" },
  { value: "all", label: "Include older postings" },
];

/** How often "Updated ..." is recomputed while no `now` is passed. */
export const UPDATED_AGO_TICK_MS = 60_000;

/** Refresh label with the provider request hint (D16); "Refresh" alone while the count is unknown. */
export function getRefreshLabel(providerRequests: number | null | undefined): string {
  if (providerRequests === null || providerRequests === undefined) return "Refresh";
  if (providerRequests === 0) return "Refresh (no provider requests)";
  return `Refresh (about ${providerRequests} provider ${providerRequests === 1 ? "request" : "requests"})`;
}

export interface ActionBarProps {
  /** Jobs in the current view and filters; null while unknown. */
  total: number | null;
  sort: FeedSort;
  onSortChange: (sort: FeedSort) => void;
  age: FeedAge;
  onAgeChange: (age: FeedAge) => void;
  /** Finish time of the latest completed search run ("Updated ..."); nothing is shown without one. */
  updatedAt?: string | null;
  /** `SearchDraft.providerRequests`: provider requests a refresh would make; null while unknown. */
  providerRequests?: number | null;
  /** Runs the search draft again (reuses fresh provider results). */
  onRefresh: () => void;
  /** True while a search run is active. */
  refreshing?: boolean;
  /** Disables Refresh, e.g. while the draft has no queries. */
  refreshDisabled?: boolean;
  /** Usually the `ScoreMatchesButton`. */
  scoreAction?: React.ReactNode;
  /** Usually the `SavedSearchesMenu`. */
  savedSearchesAction?: React.ReactNode;
  /** Reference time for "Updated ...", defaults to now (refreshed every `UPDATED_AGO_TICK_MS`). */
  now?: Date;
  sx?: SxProps<Theme>;
}

/** Inbox toolbar: count, last update, sort, posting age, refresh, score and saved searches. */
export default function ActionBar({
  total,
  sort,
  onSortChange,
  age,
  onAgeChange,
  updatedAt,
  providerRequests,
  onRefresh,
  refreshing = false,
  refreshDisabled = false,
  scoreAction,
  savedSearchesAction,
  now,
  sx,
}: ActionBarProps) {
  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    if (now) return;
    const timer = setInterval(() => setTick(new Date()), UPDATED_AGO_TICK_MS);
    return () => clearInterval(timer);
  }, [now]);
  const updatedAgo = formatUpdatedAgo(updatedAt, now ?? tick);

  return (
    <Box
      sx={[
        {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box>
        <Typography variant="body2" color="text.secondary" aria-live="polite" sx={{ fontWeight: 500 }}>
          {total === null ? "Loading jobs..." : `${total} ${total === 1 ? "job" : "jobs"}`}
        </Typography>
        {updatedAgo && (
          <Typography variant="caption" color="text.secondary">
            {`Updated ${updatedAgo}`}
          </Typography>
        )}
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <TextField
          select
          size="small"
          label="Sort by"
          value={sort}
          onChange={(event) => onSortChange(event.target.value as FeedSort)}
          sx={{ minWidth: 160 }}
        >
          {SORT_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Posting age"
          value={age}
          onChange={(event) => onAgeChange(event.target.value as FeedAge)}
          sx={{ minWidth: 160 }}
        >
          {AGE_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="outlined"
          onClick={onRefresh}
          disabled={refreshing || refreshDisabled}
          startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshIcon />}
        >
          {getRefreshLabel(providerRequests)}
        </Button>
        {scoreAction}
        {savedSearchesAction}
      </Box>
    </Box>
  );
}
