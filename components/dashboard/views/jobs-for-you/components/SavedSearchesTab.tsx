"use client";

import React, { useState } from "react";
import { Alert, Box, Button, Card, CardActions, CardContent, Chip, Skeleton, Typography } from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ConfirmationDialog from "@/components/common/ConfirmationDialog";
import { EmptyState, formatSourceName } from "@/components/jobs";
import { formatSalaryRange, queryKey } from "@/lib/jobs/jobUtils";
import { formatShortDate } from "@/lib/formatters";
import type { JobSearchFilters, MatchTier, SavedJobSearch } from "@/types/jobs.types";
import { SORT_OPTIONS } from "./ActionBar";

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
  /** Disables "Run search" (e.g. while a search runs or a saved search is being applied). */
  disabled?: boolean;
}

function SavedQueries({ search }: { search: SavedJobSearch }) {
  const aiKeys = new Set(search.aiQueryKeys);
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        Searches
      </Typography>
      <Box
        component="ul"
        aria-label={`Searches in ${search.name}`}
        sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 }}
      >
        {search.queries.map((query) => {
          const fromAi = aiKeys.has(queryKey(query));
          return (
            <li key={query}>
              <Chip
                size="small"
                label={query}
                variant={fromAi ? "filled" : "outlined"}
                color={fromAi ? "secondary" : "default"}
                icon={fromAi ? <AutoAwesomeIcon titleAccess="AI suggestion" /> : undefined}
                sx={{ maxWidth: "100%" }}
              />
            </li>
          );
        })}
      </Box>
    </Box>
  );
}

/** Saved searches (queries with AI sparkles, filters and sort) with "Run search" and "Delete". */
export default function SavedSearchesTab({
  savedSearches,
  isLoading,
  error,
  onLoad,
  onDelete,
  disabled = false,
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
        message="Save a search from the jobs toolbar to run it again later."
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
          const sortLabel = SORT_OPTIONS.find((option) => option.value === search.sort)?.label;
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
                  <SavedQueries search={search} />
                  {filterLabels.length > 0 && (
                    <Typography variant="body2" color="text.secondary">
                      {`Filters: ${filterLabels.join(", ")}`}
                    </Typography>
                  )}
                  {sortLabel && (
                    <Typography variant="body2" color="text.secondary">
                      {`Sorted by ${sortLabel}`}
                    </Typography>
                  )}
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2, pt: 0, gap: 1 }}>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<PlayArrowIcon />}
                    onClick={() => onLoad(search)}
                    disabled={disabled}
                  >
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
