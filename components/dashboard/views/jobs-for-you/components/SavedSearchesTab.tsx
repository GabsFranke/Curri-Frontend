"use client";

import React, { useState } from "react";
import { Alert, Box, Button, Card, CardActions, CardContent, Chip, Skeleton, Typography } from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { EmptyState } from "@/components/jobs";
import JobsDialog from "@/components/jobs/JobsDialog";
import { countryName } from "@/lib/jobs/countries";
import { SORT_LABELS, describeFilters, groupFilterChips } from "@/lib/jobs/jobFilters";
import { queryKey } from "@/lib/jobs/jobUtils";
import { formatShortDate } from "@/lib/formatters";
import type { SavedJobSearch } from "@/types/jobs.types";
import QueryChip from "./QueryChip";

export interface SavedSearchesTabProps {
  savedSearches: SavedJobSearch[];
  isLoading: boolean;
  error?: unknown;
  /** Loads the list again after `error`. */
  onRetry: () => void;
  onLoad: (search: SavedJobSearch) => void;
  /** Called after the user confirms; the caller reports failures. */
  onDelete: (search: SavedJobSearch) => void;
  /** Disables "Run search" (e.g. while a search runs or a saved search is being applied). */
  disabled?: boolean;
  /** Usually a `SaveSearchButton` labelled "Save current search", shown above the list. */
  saveAction?: React.ReactNode;
}

const chipListSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 } as const;

/**
 * The saved filters as read-only chips, one per field like the filter row
 * ("Title not: Senior, Lead +6"); `describeFilters` reads legacy shapes too.
 * Nothing without filters.
 */
function SavedFilters({ search }: { search: SavedJobSearch }) {
  const chips = groupFilterChips(describeFilters(search.filters));
  if (chips.length === 0) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        Filters
      </Typography>
      <Box component="ul" aria-label={`Filters in ${search.name}`} sx={chipListSx}>
        {chips.map((chip) => (
          <li key={chip.key}>
            <Chip size="small" variant="outlined" label={chip.label} sx={{ maxWidth: "100%" }} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

/** The saved Location; without one, running the search keeps the current Location (contract 1.5). */
function SavedLocation({ search }: { search: SavedJobSearch }) {
  const locations = search.locations ?? [];
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        Location
      </Typography>
      {locations.length > 0 ? (
        <Box component="ul" aria-label={`Location of ${search.name}`} sx={chipListSx}>
          {locations.map((code) => (
            <li key={code}>
              <Chip size="small" variant="outlined" label={countryName(code)} sx={{ maxWidth: "100%" }} />
            </li>
          ))}
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Not saved: runs with your current Location
        </Typography>
      )}
    </Box>
  );
}

function SavedQueries({ search }: { search: SavedJobSearch }) {
  const aiKeys = new Set(search.aiQueryKeys);
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        Searches
      </Typography>
      <Box component="ul" aria-label={`Searches in ${search.name}`} sx={chipListSx}>
        {search.queries.map((query) => (
          <li key={query}>
            <QueryChip size="small" query={query} fromAi={aiKeys.has(queryKey(query))} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

/**
 * Saved searches (queries with AI sparkles, Location, filters and sort) with
 * "Run search" and "Delete", and the `saveAction` above them.
 */
export default function SavedSearchesTab({
  savedSearches,
  isLoading,
  error,
  onRetry,
  onLoad,
  onDelete,
  disabled = false,
  saveAction,
}: SavedSearchesTabProps) {
  const [pendingDelete, setPendingDelete] = useState<SavedJobSearch | null>(null);

  const renderList = () => {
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
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          Could not load your saved searches.
        </Alert>
      );
    }
    if (savedSearches.length === 0) {
      return (
        <EmptyState
          icon={<BookmarksOutlinedIcon />}
          title="No saved searches yet"
          message="Set up your searches and filters on the Jobs tab, then use Save search."
        />
      );
    }
    return renderCards();
  };

  const renderCards = () => (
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
          const sortLabel = search.sort && Object.prototype.hasOwnProperty.call(SORT_LABELS, search.sort)
            ? SORT_LABELS[search.sort]
            : undefined;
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
                  <SavedLocation search={search} />
                  <SavedFilters search={search} />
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
      <JobsDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        maxWidth="xs"
        fullScreen={false}
        title="Delete saved search?"
        // The sentence describes the dialog, so it is announced with the title.
        subtitle={pendingDelete ? `"${pendingDelete.name}" will be removed.` : undefined}
        actions={
          <>
            <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button
              variant="contained"
              color="error"
              autoFocus
              onClick={() => {
                const target = pendingDelete;
                setPendingDelete(null);
                if (target) onDelete(target);
              }}
            >
              Confirm
            </Button>
          </>
        }
      />
    </>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {saveAction && <Box sx={{ display: "flex", justifyContent: "flex-end" }}>{saveAction}</Box>}
      {renderList()}
    </Box>
  );
}
