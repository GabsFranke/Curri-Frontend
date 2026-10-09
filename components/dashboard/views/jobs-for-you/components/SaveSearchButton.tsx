"use client";

import React, { useId, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import type { ButtonProps } from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { countryName } from "@/lib/jobs/countries";
import { SORT_LABELS, describeFilters } from "@/lib/jobs/jobFilters";
import { getJobsErrorCode, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { FeedSort, JobSearchFilters } from "@/types/jobs.types";

/** `CreateSavedSearchRequest.name` limit. */
export const MAX_SAVED_SEARCH_NAME = 80;

export interface SaveSearchButtonProps {
  /** The draft queries; nothing can be saved without one. */
  queries: string[];
  /** The draft Location (ISO country codes). */
  locations: string[];
  /** The filters and sort on screen (mirrored into the draft the save snapshots). */
  filters: JobSearchFilters;
  sort: FeedSort;
  /** Name prefilled in the dialog. */
  defaultName?: string;
  /** Saves the current search; same name overwrites. May reject (409 SAVED_SEARCHES_LIMIT). */
  onSave: (name: string) => Promise<void>;
  disabled?: boolean;
  label?: string;
  variant?: ButtonProps["variant"];
}

const listSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 } as const;

function SummaryList({ label, items }: { label: string; items: string[] }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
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
 * "Save search" (D4): a dialog with the name and a read-only summary of what
 * is saved (the searches, the Location, the filters and the sort). Saving
 * with an existing name replaces that saved search.
 */
export default function SaveSearchButton({
  queries,
  locations,
  filters,
  sort,
  defaultName = "",
  onSave,
  disabled = false,
  label = "Save search",
  variant = "outlined",
}: SaveSearchButtonProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const titleId = useId();

  const filterLabels = describeFilters(filters).map((chip) => chip.label);

  const openDialog = () => {
    setName(defaultName.slice(0, MAX_SAVED_SEARCH_NAME));
    setSaveError(null);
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
        onClick={openDialog}
        disabled={disabled || queries.length === 0}
        startIcon={<SaveOutlinedIcon />}
        aria-haspopup="dialog"
      >
        {label}
      </Button>

      <Dialog
        open={open}
        onClose={saving ? undefined : () => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby={titleId}
      >
        <form onSubmit={handleSave}>
          <DialogTitle id={titleId}>Save this search</DialogTitle>
          <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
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
            <SummaryList label="Searches" items={queries} />
            {locations.length > 0 ? (
              <SummaryList label="Location" items={locations.map(countryName)} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                No location
              </Typography>
            )}
            {filterLabels.length > 0 ? (
              <SummaryList label="Filters" items={filterLabels} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                No filters
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {`Sorted by ${SORT_LABELS[sort]}`}
            </Typography>
          </DialogContent>
          <DialogActions>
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
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
