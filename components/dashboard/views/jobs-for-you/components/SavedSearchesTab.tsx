"use client";

import React, { useState } from "react";
import { Alert, Box, Button, Card, CardActions, CardContent, Skeleton, Typography } from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ConfirmationDialog from "@/components/common/ConfirmationDialog";
import { EmptyState, SearchBar, formatSourceName } from "@/components/jobs";
import { formatSalaryRange } from "@/lib/jobs/jobUtils";
import { formatShortDate } from "@/lib/formatters";
import type { JobSearchFilters, MatchTier, SavedJobSearch } from "@/types/jobs.types";

const TIER_LABELS: Record<MatchTier, string> = {
  strong: "Strong matches",
  moderate: "Moderate matches",
  weak: "Weak matches",
};

/** Short human-readable labels for the active filters. */
export function describeFilters(filters: JobSearchFilters | null): string[] {
  if (!filters) return [];
  const labels: string[] = [];
  if (filters.remote) labels.push("Remote only");
  if (filters.salaryMin !== undefined) {
    labels.push(formatSalaryRange(filters.salaryMin, undefined) ?? `From ${filters.salaryMin}`);
  }
  if (filters.sources?.length) labels.push(filters.sources.map(formatSourceName).join(", "));
  if (filters.matchTier) labels.push(TIER_LABELS[filters.matchTier]);
  return labels;
}

export interface SavedSearchesTabProps {
  savedSearches: SavedJobSearch[];
  isLoading: boolean;
  error?: unknown;
  onLoad: (search: SavedJobSearch) => void;
  /** Called after the user confirms; the caller reports failures. */
  onDelete: (search: SavedJobSearch) => void;
}

/** Saved query sets with "Run search" and "Delete". */
export default function SavedSearchesTab({
  savedSearches,
  isLoading,
  error,
  onLoad,
  onDelete,
}: SavedSearchesTabProps) {
  const [pendingDelete, setPendingDelete] = useState<SavedJobSearch | null>(null);

  if (isLoading) {
    return (
      <Box aria-busy sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {[0, 1].map((index) => (
          <Skeleton key={index} variant="rounded" height={120} />
        ))}
      </Box>
    );
  }

  if (error && savedSearches.length === 0) {
    return <Alert severity="error">Could not load your saved searches.</Alert>;
  }

  if (savedSearches.length === 0) {
    return (
      <EmptyState
        icon={<BookmarksOutlinedIcon />}
        title="No saved searches"
        message="Save a search from the results toolbar to run it again later."
      />
    );
  }

  return (
    <>
      <Box
        component="ul"
        aria-label="Saved searches"
        sx={{
          listStyle: "none",
          p: 0,
          m: 0,
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
        }}
      >
        {savedSearches.map((search) => {
          const filterLabels = describeFilters(search.filters);
          return (
            <li key={search.id}>
              <Card variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                <CardContent sx={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 1.5 }}>
                  <Box>
                    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                      {search.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {`Updated ${formatShortDate(search.updatedAt)}`}
                    </Typography>
                  </Box>
                  <SearchBar variant="multi" queries={search.queries} label="Searches" />
                  {filterLabels.length > 0 && (
                    <Typography variant="body2" color="text.secondary">
                      {`Filters: ${filterLabels.join(", ")}`}
                    </Typography>
                  )}
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2, pt: 0, gap: 1 }}>
                  <Button variant="contained" size="small" startIcon={<PlayArrowIcon />} onClick={() => onLoad(search)}>
                    Run search
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    startIcon={<DeleteOutlineIcon />}
                    onClick={() => setPendingDelete(search)}
                    aria-label={`Delete saved search ${search.name}`}
                  >
                    Delete
                  </Button>
                </CardActions>
              </Card>
            </li>
          );
        })}
      </Box>
      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          const target = pendingDelete;
          setPendingDelete(null);
          if (target) onDelete(target);
        }}
        title="Delete saved search?"
        description={pendingDelete ? `"${pendingDelete.name}" will be removed.` : ""}
      />
    </>
  );
}
