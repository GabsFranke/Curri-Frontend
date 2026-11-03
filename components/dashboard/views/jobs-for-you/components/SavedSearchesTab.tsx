"use client";

import React, { useId } from "react";
import { Alert, Box, Button, Chip, Skeleton, Typography } from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import EmptyState from "@/components/ui/EmptyState";
import EntityMenu from "@/components/ui/EntityMenu";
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
  /** Called after the menu's inline confirm; the caller reports failures. */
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
      <Typography
        variant="eyebrow"
        component="p"
        sx={{
          color: "text.secondary",
          mb: 0.75
        }}>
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
      <Typography
        variant="eyebrow"
        component="p"
        sx={{
          color: "text.secondary",
          mb: 0.75
        }}>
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
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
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
      <Typography
        variant="eyebrow"
        component="p"
        sx={{
          color: "text.secondary",
          mb: 0.75
        }}>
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

/** One saved search as a panel card: name and dates, its chips, and "Run search" under a divider; Delete is in its menu. */
function SavedSearchCard({
  search,
  disabled,
  onLoad,
  onDelete,
}: {
  search: SavedJobSearch;
  disabled: boolean;
  onLoad: (search: SavedJobSearch) => void;
  onDelete: (search: SavedJobSearch) => void;
}) {
  const titleId = useId();
  const sortLabel =
    search.sort && Object.prototype.hasOwnProperty.call(SORT_LABELS, search.sort) ? SORT_LABELS[search.sort] : undefined;
  return (
    <Box
      component="article"
      aria-labelledby={titleId}
      sx={(theme) => ({
        height: "100%",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.lg}px`,
        bgcolor: "background.paper",
      })}
    >
      <Box sx={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 1.5, px: 2, pt: 1.75, pb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography id={titleId} variant="body2" component="h3" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
              {search.name}
            </Typography>
            <Box
              sx={{ display: "flex", flexWrap: "wrap", columnGap: 1.5, mt: 0.25, color: "text.secondary", typography: "caption" }}
            >
              <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                {`Updated ${formatShortDate(search.updatedAt)}`}
              </Box>
              {sortLabel && <span>{`Sorted by ${sortLabel}`}</span>}
            </Box>
          </Box>
          <EntityMenu
            label={`More for ${search.name}`}
            entityName="saved search"
            actions={[]}
            onDelete={() => onDelete(search)}
            confirmQuestion={`Delete "${search.name}"?`}
          />
        </Box>
        <SavedQueries search={search} />
        <SavedLocation search={search} />
        <SavedFilters search={search} />
      </Box>
      <Box sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<PlayArrowIcon />}
          onClick={() => onLoad(search)}
          disabled={disabled}
          sx={{ height: 30, fontWeight: 600, borderColor: "divider" }}
        >
          Run search
        </Button>
      </Box>
    </Box>
  );
}

/**
 * Saved searches (queries with AI sparkles, Location, filters and sort) as
 * panel cards with "Run search" and a menu with Delete (confirmed in the
 * menu), and the `saveAction` above them.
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
  const renderList = () => {
    if (isLoading) {
      return (
        <Box aria-busy sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {[0, 1].map((index) => (
            <Skeleton
              key={index}
              variant="rounded"
              height={120}
              sx={(theme) => ({ borderRadius: `${theme.tokens.radius.lg}px` })}
            />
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
          description="Set up your searches and filters on the Jobs tab, then use Save search."
        />
      );
    }
    return (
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
        {savedSearches.map((search) => (
          <li key={search.id}>
            <SavedSearchCard search={search} disabled={disabled} onLoad={onLoad} onDelete={onDelete} />
          </li>
        ))}
      </Box>
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {saveAction && <Box sx={{ display: "flex", justifyContent: "flex-end" }}>{saveAction}</Box>}
      {renderList()}
    </Box>
  );
}
