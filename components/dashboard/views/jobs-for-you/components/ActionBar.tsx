"use client";

import React from "react";
import { Box, Button, CircularProgress, MenuItem, TextField, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import RefreshIcon from "@mui/icons-material/Refresh";
import type { JobSort } from "@/types/jobs.types";

export const SORT_OPTIONS: Array<{ value: JobSort; label: string }> = [
  { value: "relevance", label: "Relevance" },
  { value: "date", label: "Newest" },
  { value: "match", label: "Best match" },
];

export interface ActionBarProps {
  /** Total results across pages; null while unknown. */
  total: number | null;
  sort: JobSort;
  onSortChange: (sort: JobSort) => void;
  /** Re-runs the search bypassing the provider cache. */
  onRefresh: () => void;
  refreshing?: boolean;
  disabled?: boolean;
  /** Usually the `ScoreMatchesButton`. */
  scoreAction?: React.ReactNode;
  /** Usually the `SavedSearchesMenu`. */
  savedSearchesAction?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/** Results toolbar: count, sort, refresh, score and saved searches. */
export default function ActionBar({
  total,
  sort,
  onSortChange,
  onRefresh,
  refreshing = false,
  disabled = false,
  scoreAction,
  savedSearchesAction,
  sx,
}: ActionBarProps) {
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
      <Typography variant="body2" color="text.secondary" aria-live="polite" sx={{ fontWeight: 500 }}>
        {total === null ? "Searching..." : `${total} ${total === 1 ? "job" : "jobs"} found`}
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <TextField
          select
          size="small"
          label="Sort by"
          value={sort}
          disabled={disabled}
          onChange={(event) => onSortChange(event.target.value as JobSort)}
          sx={{ minWidth: 140 }}
        >
          {SORT_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="outlined"
          onClick={onRefresh}
          disabled={disabled || refreshing}
          startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshIcon />}
        >
          Refresh
        </Button>
        {scoreAction}
        {savedSearchesAction}
      </Box>
    </Box>
  );
}
