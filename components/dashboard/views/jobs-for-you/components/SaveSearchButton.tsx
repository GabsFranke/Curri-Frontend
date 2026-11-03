"use client";

import React, { useId, useState } from "react";
import { Box, Button, Chip, CircularProgress, TextField, Typography } from "@mui/material";
import type { ButtonProps } from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import JobsDialog from "@/components/jobs/JobsDialog";
import { countryName } from "@/lib/jobs/countries";
import { SORT_LABELS, describeFilters, groupFilterChips } from "@/lib/jobs/jobFilters";
import { getJobsErrorCode, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { FeedSort, JobSearchFilters } from "@/types/jobs.types";

/** `CreateSavedSearchRequest.name` limit. */
export const MAX_SAVED_SEARCH_NAME = 80;

/** "React developer in Argentina": the first search and the first Location country, cut to the name limit. */
export function defaultSearchName(queries: readonly string[], locations: readonly string[]): string {
  const [query = ""] = queries;
  const name = locations.length > 0 && query ? `${query} in ${countryName(locations[0])}` : query;
  return name.slice(0, MAX_SAVED_SEARCH_NAME);
}

export interface SaveSearchButtonProps {
  /** The draft queries; nothing can be saved without one. */
  queries: string[];
  /** The draft Location (ISO country codes). */
  locations: string[];
  /** The filters and sort on screen (mirrored into the draft the save snapshots). */
  filters: JobSearchFilters;
  sort: FeedSort;
  /** Saves the current search; same name overwrites. May reject (409 SAVED_SEARCHES_LIMIT). */
  onSave: (name: string) => Promise<void>;
  disabled?: boolean;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}

const listSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 } as const;

function SummaryList({ label, items }: { label: string; items: string[] }) {
  return (
    <Box>
      <Typography
        variant="caption"
        component="p"
        sx={{
          color: "text.secondary",
          mb: 0.5
        }}>
        {label}
      </Typography>
      <Box component="ul" aria-label={label} sx={listSx}>
        {items.map((item) => (
          <li key={item}>
            <Chip size="small" variant="outlined" label={item} sx={{ maxWidth: "100%" }} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

/**
 * "Save search" (D4): a dialog with the name (prefilled with the first search
 * and Location country) and one line saying what is saved ("9 searches ·
 * Argentina · 10 filters · Sorted by Recently posted"), whose "Show details"
 * lists the searches, the Location and the filters. Saving with an existing
 * name replaces that saved search.
 */
export default function SaveSearchButton({
  queries,
  locations,
  filters,
  sort,
  onSave,
  disabled = false,
  label = "Save search",
  variant = "outlined",
  size,
}: SaveSearchButtonProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const detailsId = useId();

  const filterChips = describeFilters(filters);
  const filterCount = filterChips.length;
  const summary = [
    `${queries.length} ${queries.length === 1 ? "search" : "searches"}`,
    locations.length > 0 ? locations.map(countryName).join(", ") : "No location",
    filterCount > 0 ? `${filterCount} ${filterCount === 1 ? "filter" : "filters"}` : "No filters",
    `Sorted by ${SORT_LABELS[sort]}`,
  ].join(" · ");

  const openDialog = () => {
    setName(defaultSearchName(queries, locations));
    setSaveError(null);
    setShowDetails(false);
    setOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(trimmed);
      setOpen(false);
    } catch (err) {
      setSaveError(
        getJobsErrorCode(err) === "SAVED_SEARCHES_LIMIT"
          ? "You can keep up to 20 saved searches. Delete one first."
          : getJobsErrorMessage(err, "Could not save the search. Please try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={openDialog}
        disabled={disabled || queries.length === 0}
        startIcon={<SaveOutlinedIcon />}
        aria-haspopup="dialog"
      >
        {label}
      </Button>

      <JobsDialog
        open={open}
        onClose={() => setOpen(false)}
        busy={saving}
        title="Save this search"
        onSubmit={handleSave}
        actions={
          <>
            <Button onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving || !name.trim()}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              Save
            </Button>
          </>
        }
      >
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={Boolean(saveError)}
          helperText={saveError ?? "Saving with an existing name replaces it."}
          slotProps={{ htmlInput: { maxLength: MAX_SAVED_SEARCH_NAME } }}
        />
        <Box>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {summary}
          </Typography>
          <Button
            size="small"
            onClick={() => setShowDetails((current) => !current)}
            aria-expanded={showDetails}
            aria-controls={showDetails ? detailsId : undefined}
            sx={{ ml: -1, mt: 0.5 }}
          >
            {showDetails ? "Hide details" : "Show details"}
          </Button>
        </Box>
        {showDetails && (
          <Box id={detailsId} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <SummaryList label="Searches" items={queries} />
            {locations.length > 0 && <SummaryList label="Location" items={locations.map(countryName)} />}
            {filterCount > 0 && (
              <SummaryList label="Filters" items={groupFilterChips(filterChips).map((group) => group.label)} />
            )}
          </Box>
        )}
      </JobsDialog>
    </>
  );
}
