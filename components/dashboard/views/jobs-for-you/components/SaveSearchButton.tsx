"use client";

import React, { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Box, Button, Chip, CircularProgress, TextField, Typography } from "@mui/material";
import type { ButtonProps } from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import JobsDialog from "@/components/jobs/JobsDialog";
import { countryNameIn } from "@/lib/jobs/countries";
import { describeFilters, groupFilterChips, sortLabels } from "@/lib/jobs/jobFilters";
import { getJobsErrorCode, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { FeedSort, JobSearchFilters } from "@/types/jobs.types";
import { englishJobsT, type JobsT } from "../jobsT";

/** `CreateSavedSearchRequest.name` limit. */
export const MAX_SAVED_SEARCH_NAME = 80;

/** "React developer in Argentina": the first search and the first Location country, cut to the name limit. */
export function defaultSearchName(
  queries: readonly string[],
  locations: readonly string[],
  t: JobsT = englishJobsT,
  locale = "en"
): string {
  const [query = ""] = queries;
  const name =
    locations.length > 0 && query ? t("saveSearch.defaultName", { query, country: countryNameIn(locations[0], locale) }) : query;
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
  label,
  variant = "outlined",
  size,
}: SaveSearchButtonProps) {
  const t = useTranslations("jobsForYou");
  const locale = useLocale();
  const text = useJobsText();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const detailsId = useId();

  const filterChips = describeFilters(filters, text);
  const filterCount = filterChips.length;
  const summary = [
    t("saveSearch.searchCount", { count: queries.length }),
    locations.length > 0 ? locations.map((code) => countryNameIn(code, locale)).join(", ") : t("saveSearch.noLocation"),
    filterCount > 0 ? t("saveSearch.filterCount", { count: filterCount }) : t("saveSearch.noFilters"),
    t("saveSearch.sortedBy", { sort: sortLabels(text)[sort] }),
  ].join(" · ");

  const openDialog = () => {
    setName(defaultSearchName(queries, locations, t, locale));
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
          ? t("saveSearch.limit")
          : getJobsErrorMessage(err, t("saveSearch.failed"), text)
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
        {label ?? t("saveSearch.save")}
      </Button>

      <JobsDialog
        open={open}
        onClose={() => setOpen(false)}
        busy={saving}
        title={t("saveSearch.title")}
        onSubmit={handleSave}
        actions={
          <>
            <Button onClick={() => setOpen(false)} disabled={saving}>
              {t("saveSearch.cancel")}
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving || !name.trim()}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {t("saveSearch.confirm")}
            </Button>
          </>
        }
      >
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          label={t("saveSearch.name")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={Boolean(saveError)}
          helperText={saveError ?? t("saveSearch.nameHelp")}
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
            {showDetails ? t("saveSearch.hideDetails") : t("saveSearch.showDetails")}
          </Button>
        </Box>
        {showDetails && (
          <Box id={detailsId} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <SummaryList label={t("saveSearch.searches")} items={queries} />
            {locations.length > 0 && <SummaryList label={t("saveSearch.location")} items={locations.map((code) => countryNameIn(code, locale))} />}
            {filterCount > 0 && (
              <SummaryList label={t("saveSearch.filters")} items={groupFilterChips(filterChips, text).map((group) => group.label)} />
            )}
          </Box>
        )}
      </JobsDialog>
    </>
  );
}
