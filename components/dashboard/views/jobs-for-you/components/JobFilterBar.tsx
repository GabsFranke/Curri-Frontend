"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Box, Button, Popover, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import TuneIcon from "@mui/icons-material/Tune";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import {
  clearFiltersInView,
  describeFiltersInView,
  groupFilterChips,
  type FilterCategoryId,
  type FilterChipGroup,
  type FilterKey,
} from "@/lib/jobs/jobFilters";
import type { FeedSort, FeedView, JobSearchFilters } from "@/types/jobs.types";
import FilterPill, { CountBadge, REMOVE_BUTTON_ATTR, useFocusAfterRemove } from "./FilterPill";
import SortMenuButton, { toolbarButtonSx } from "./SortMenuButton";

const listResetSx = { listStyle: "none", p: 0, m: 0 } as const;

export interface JobFilterBarProps {
  filters: JobSearchFilters;
  /** Status view on screen: outside All, "Hide viewed" and "Hide applied" do nothing, so they get no chip. */
  view: FeedView;
  /** Receives the filters without the removed values, or without every value of this view for "Clear all". */
  onFiltersChange: (filters: JobSearchFilters) => void;
  /** Opens the filters dialog, at a category when a chip label was clicked. */
  onOpenFilters: (category?: FilterCategoryId) => void;
  sort: FeedSort;
  onSortChange: (sort: FeedSort) => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * The inbox filter row (D1, B2): "Filters" (with the number of active
 * values), one removable chip per filter field, "Clear all", and the sort
 * menu on the right. A field with one value is today's chip (its label opens
 * the dialog at its category); several values make one chip ("Title not:
 * Senior, Lead +6") whose x removes them all and whose label opens a popover
 * listing each value with its own x, plus "Edit in Filters". The popover
 * closes by itself when the last value goes. Focus moves to a neighbouring
 * chip (or Filters) when a chip goes away. From `sm` the chips wrap between
 * the two buttons; below it they scroll sideways on their own line, so the
 * page never scrolls horizontally.
 */
export default function JobFilterBar({
  filters,
  view,
  onFiltersChange,
  onOpenFilters,
  sort,
  onSortChange,
  disabled = false,
  sx,
}: JobFilterBarProps) {
  const chips = describeFiltersInView(filters, view);
  const groups = groupFilterChips(chips);
  const count = chips.length;
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const markRemoval = useFocusAfterRemove(
    JSON.stringify(chips.map((chip) => chip.key)),
    () => filtersButtonRef.current
  );
  const popoverTitleId = useId();

  /** The field whose values the popover lists, and the chip (`li`) it hangs from. */
  const [popover, setPopover] = useState<{ field: FilterKey; anchor: HTMLElement } | null>(null);
  const openGroup = popover ? groups.find((group) => group.field === popover.field) : undefined;
  const popoverOpen = Boolean(popover && openGroup);
  // Kept for the close transition and for focus once the popover has closed.
  const lastGroupRef = useRef<FilterChipGroup | undefined>(undefined);
  const lastAnchorRef = useRef<HTMLElement | null>(null);
  if (openGroup) lastGroupRef.current = openGroup;
  if (popover) lastAnchorRef.current = popover.anchor;
  const shownGroup = openGroup ?? lastGroupRef.current;

  // Focus returns to the chip once the popover closes, unless the chip went away with its last value.
  const focusChipOnCloseRef = useRef(true);
  const wasOpenRef = useRef(popoverOpen);
  useEffect(() => {
    if (wasOpenRef.current && !popoverOpen && focusChipOnCloseRef.current) {
      lastAnchorRef.current?.querySelector<HTMLElement>("button")?.focus();
    }
    focusChipOnCloseRef.current = true;
    wasOpenRef.current = popoverOpen;
  }, [popoverOpen]);

  const closePopover = () => setPopover(null);

  const removeFromPopover = (event: React.MouseEvent<HTMLButtonElement>, group: FilterChipGroup, index: number) => {
    if (group.chips.length > 1) {
      markRemoval(event.currentTarget);
    } else {
      // The chip goes away with its last value: focus moves as if its own x had been used.
      const chipRemove = lastAnchorRef.current?.querySelector<HTMLElement>(`[${REMOVE_BUTTON_ATTR}]`);
      if (chipRemove) markRemoval(chipRemove);
      focusChipOnCloseRef.current = false;
      closePopover();
    }
    onFiltersChange(group.chips[index].remove());
  };

  const renderChip = (group: FilterChipGroup) => {
    const several = group.chips.length > 1;
    return (
      <FilterPill
        label={group.label}
        onClick={(event) => {
          if (!several) {
            onOpenFilters(group.category);
            return;
          }
          const anchor = event.currentTarget.closest("li");
          if (anchor) setPopover({ field: group.field, anchor });
        }}
        buttonLabel={several ? `${group.name}: ${group.chips.length} values, show all` : undefined}
        expanded={popover?.field === group.field ? true : several ? false : undefined}
        removeLabel={several ? `Remove ${group.name} filters (${group.chips.length})` : undefined}
        onRemove={(event) => {
          markRemoval(event.currentTarget);
          onFiltersChange(group.remove());
        }}
        disabled={disabled}
        sx={{ maxWidth: 280 }}
      />
    );
  };

  return (
    <Box
      sx={[
        { display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 1, minWidth: 0 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Button
        ref={filtersButtonRef}
        variant="outlined"
        color="inherit"
        onClick={() => onOpenFilters()}
        disabled={disabled}
        startIcon={<TuneIcon />}
        endIcon={count > 0 ? <CountBadge count={count} strong /> : undefined}
        aria-haspopup="dialog"
        aria-label={count > 0 ? `Filters, ${count} active` : "Filters"}
        sx={toolbarButtonSx}
      >
        Filters
      </Button>

      {count > 0 && (
        <Box
          component="ul"
          aria-label="Active filters"
          sx={{
            ...listResetSx,
            // Below sm: a full-width second line that scrolls sideways.
            order: { xs: 1, sm: 0 },
            flex: { xs: "1 1 100%", sm: "1 1 0" },
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            flexWrap: { xs: "nowrap", sm: "wrap" },
            overflowX: { xs: "auto", sm: "visible" },
            py: { xs: 0.5, sm: 0 },
          }}
        >
          {groups.map((group) => (
            <Box component="li" key={group.key} sx={{ flexShrink: 0, maxWidth: "100%" }}>
              {renderChip(group)}
            </Box>
          ))}
          <Box component="li" sx={{ flexShrink: 0 }}>
            <Button
              size="small"
              onClick={(event) => {
                markRemoval(event.currentTarget);
                onFiltersChange(clearFiltersInView(filters, view));
              }}
              disabled={disabled}
              sx={{ whiteSpace: "nowrap" }}
            >
              Clear all
            </Button>
          </Box>
        </Box>
      )}

      <SortMenuButton sort={sort} onChange={onSortChange} disabled={disabled} sx={{ ml: "auto" }} />

      <Popover
        open={popoverOpen}
        anchorEl={popover?.anchor}
        onClose={closePopover}
        disableRestoreFocus
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-labelledby": popoverTitleId,
            sx: { ...jobsPaperSx, mt: 1, p: 1.5, width: 320, maxWidth: "calc(100% - 32px)" },
          },
        }}
      >
        {shownGroup && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography id={popoverTitleId} variant="subtitle2" component="h3">
              {`${shownGroup.name} filters`}
            </Typography>
            <Box component="ul" sx={{ ...listResetSx, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {shownGroup.chips.map((chip, index) => (
                <Box component="li" key={chip.key} sx={{ maxWidth: "100%" }}>
                  <FilterPill
                    label={shownGroup.values[index]}
                    removeLabel={`Remove ${chip.label}`}
                    onRemove={(event) => removeFromPopover(event, shownGroup, index)}
                    disabled={disabled}
                  />
                </Box>
              ))}
            </Box>
            <Button
              size="small"
              onClick={() => {
                closePopover();
                onOpenFilters(shownGroup.category);
              }}
              sx={{ alignSelf: "flex-start", ml: -0.5 }}
            >
              Edit in Filters
            </Button>
          </Box>
        )}
      </Popover>
    </Box>
  );
}
