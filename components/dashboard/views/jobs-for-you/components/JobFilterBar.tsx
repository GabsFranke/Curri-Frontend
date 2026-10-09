"use client";

import React from "react";
import { Box, Button } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import TuneIcon from "@mui/icons-material/Tune";
import { describeFilters, type FilterCategoryId } from "@/lib/jobs/jobFilters";
import type { FeedSort, JobSearchFilters } from "@/types/jobs.types";
import FilterPill, { CountBadge } from "./FilterPill";
import SortMenuButton from "./SortMenuButton";

export interface JobFilterBarProps {
  filters: JobSearchFilters;
  /** Receives the filters without a removed value, or `{}` for "Clear all". */
  onFiltersChange: (filters: JobSearchFilters) => void;
  /** Opens the filters dialog, at a category when a chip label was clicked. */
  onOpenFilters: (category?: FilterCategoryId) => void;
  sort: FeedSort;
  onSortChange: (sort: FeedSort) => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * The inbox filter row (D1): "Filters" (with the number of active values),
 * one removable chip per active value (its label opens the dialog at its
 * category), "Clear all", and the sort menu on the right. From `sm` the chips
 * wrap between the two buttons; below it they scroll sideways on their own
 * line, so the page never scrolls horizontally.
 */
export default function JobFilterBar({
  filters,
  onFiltersChange,
  onOpenFilters,
  sort,
  onSortChange,
  disabled = false,
  sx,
}: JobFilterBarProps) {
  const chips = describeFilters(filters);
  const count = chips.length;

  return (
    <Box
      sx={[
        { display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 1, minWidth: 0 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Button
        variant="outlined"
        color="inherit"
        onClick={() => onOpenFilters()}
        disabled={disabled}
        startIcon={<TuneIcon />}
        endIcon={count > 0 ? <CountBadge count={count} strong /> : undefined}
        aria-haspopup="dialog"
        aria-label={count > 0 ? `Filters, ${count} active` : "Filters"}
        sx={{ flexShrink: 0, borderColor: "divider" }}
      >
        Filters
      </Button>

      {count > 0 && (
        <Box
          component="ul"
          aria-label="Active filters"
          sx={{
            // Below sm: a full-width second line that scrolls sideways.
            order: { xs: 1, sm: 0 },
            flex: { xs: "1 1 100%", sm: "1 1 0" },
            minWidth: 0,
            listStyle: "none",
            p: 0,
            m: 0,
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            flexWrap: { xs: "nowrap", sm: "wrap" },
            overflowX: { xs: "auto", sm: "visible" },
            py: { xs: 0.5, sm: 0 },
          }}
        >
          {chips.map((chip) => (
            <Box component="li" key={chip.key} sx={{ flexShrink: 0, maxWidth: "100%" }}>
              <FilterPill
                label={chip.label}
                onClick={() => onOpenFilters(chip.category)}
                onRemove={() => onFiltersChange(chip.remove())}
                disabled={disabled}
                sx={{ maxWidth: 280 }}
              />
            </Box>
          ))}
          <Box component="li" sx={{ flexShrink: 0 }}>
            <Button size="small" onClick={() => onFiltersChange({})} disabled={disabled} sx={{ whiteSpace: "nowrap" }}>
              Clear all
            </Button>
          </Box>
        </Box>
      )}

      <SortMenuButton sort={sort} onChange={onSortChange} disabled={disabled} sx={{ ml: "auto" }} />
    </Box>
  );
}
