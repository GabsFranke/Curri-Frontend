"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Box, Button, Popover, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import TuneIcon from "@mui/icons-material/Tune";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import {
  describeFilters,
  describeFiltersInView,
  groupFilterChips,
  removeFilterChip,
  removeFilterField,
  type FilterCategoryId,
  type FilterChip,
  type FilterChipGroup,
  type FilterKey,
} from "@/lib/jobs/jobFilters";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { FeedSort, FeedView, JobSearchFilters } from "@/types/jobs.types";
import FilterPill, { CountBadge, REMOVE_BUTTON_ATTR, useFocusAfterRemove } from "./FilterPill";
import SortMenuButton, { toolbarButtonSx } from "./SortMenuButton";

const listResetSx = { listStyle: "none", p: 0, m: 0 } as const;

export interface JobFilterBarProps {
  filters: JobSearchFilters;
  /** Status view on screen: only All is filtered, the other views show Sort alone. */
  view: FeedView;
  /**
   * Receives an updater that removes values from the latest filters (several
   * quick removals build on each other), or every value for "Clear all".
   */
  onFiltersChange: (update: (current: JobSearchFilters) => JobSearchFilters) => void;
  /** Opens the filters panel at a category's group (a chip's label, or Edit in Filters). */
  onOpenFilters: (category: FilterCategoryId) => void;
  /** The Filters button: opens or closes the filters panel. */
  onToggleFilters: () => void;
  /** The filters panel is open (the Filters button's `aria-expanded`). */
  filtersOpen: boolean;
  /** Id of the filters panel: the Filters button's `aria-controls` while the panel is open (mounted). */
  filtersPanelId?: string;
  sort: FeedSort;
  onSortChange: (sort: FeedSort) => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * The inbox filter row (D1, B2): "Filters" (with the number of active
 * values), which opens and closes the filters panel, one removable chip per
 * filter field, "Clear all", and the sort menu on the right. A field with one
 * value is today's chip (its label opens the panel at its group); several
 * values make one chip ("Title not: Senior, Lead +6") whose x removes them
 * all and whose label opens a popover listing each value with its own x,
 * plus "Edit in Filters". A removed value leaves the popover at once, and the
 * popover closes by itself when the last value goes. Focus moves to a
 * neighbouring chip (or Filters) when a chip goes away. From `sm` the chips wrap between
 * the two buttons; below it they scroll sideways on their own line, so the
 * page never scrolls horizontally.
 *
 * Saved, Applied and Hidden are never filtered (`filtersInView`): there the
 * row holds the sort menu, and a line saying the filters are kept for All
 * when there are any.
 */
export default function JobFilterBar({
  filters,
  view,
  onFiltersChange,
  onOpenFilters,
  onToggleFilters,
  filtersOpen,
  filtersPanelId,
  sort,
  onSortChange,
  disabled = false,
  sx,
}: JobFilterBarProps) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  const chips = describeFiltersInView(filters, view, text);
  const groups = groupFilterChips(chips, text);
  const count = chips.length;
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  /** Values removed from the open popover: hidden at once, before the filters come back. */
  const [removedKeys, setRemovedKeys] = useState<string[]>([]);
  const markRemoval = useFocusAfterRemove(
    JSON.stringify([chips.map((chip) => chip.key), removedKeys]),
    () => filtersButtonRef.current
  );
  const popoverTitleId = useId();

  /** The field whose values the popover lists, and the chip (`li`) it hangs from. */
  const [popover, setPopover] = useState<{ field: FilterKey; anchor: HTMLElement } | null>(null);
  const openGroup = popover ? groups.find((group) => group.field === popover.field) : undefined;
  // Kept for the close transition and for focus once the popover has closed.
  const lastGroupRef = useRef<FilterChipGroup | undefined>(undefined);
  const lastAnchorRef = useRef<HTMLElement | null>(null);
  if (openGroup) lastGroupRef.current = openGroup;
  if (popover) lastAnchorRef.current = popover.anchor;
  const shownGroup = openGroup ?? lastGroupRef.current;
  const shownValues = (shownGroup?.chips ?? [])
    .map((chip, index) => ({ chip, value: shownGroup?.values[index] ?? chip.label }))
    .filter(({ chip }) => !removedKeys.includes(chip.key));
  const popoverOpen = Boolean(popover && openGroup && shownValues.length > 0);
  // Outside All every filter waits for All: none is removed here.
  const keptForAll = view !== "all" && describeFilters(filters, text).length > 0;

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

  const removeFromPopover = (event: React.MouseEvent<HTMLButtonElement>, chip: FilterChip) => {
    if (shownValues.length > 1) {
      markRemoval(event.currentTarget);
      setRemovedKeys((keys) => [...keys, chip.key]);
    } else {
      // The chip goes away with its last value: focus moves as if its own x had been
      // used, once the filters come back (the popover just closes meanwhile).
      const chipRemove = lastAnchorRef.current?.querySelector<HTMLElement>(`[${REMOVE_BUTTON_ATTR}]`);
      if (chipRemove) markRemoval(chipRemove);
      focusChipOnCloseRef.current = false;
      closePopover();
    }
    onFiltersChange((current) => removeFilterChip(current, chip));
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
          if (!anchor) return;
          setRemovedKeys([]);
          setPopover({ field: group.field, anchor });
        }}
        buttonLabel={several ? t("jobFilterBar.showAll", { name: group.name, count: group.chips.length }) : undefined}
        expanded={popover?.field === group.field ? true : several ? false : undefined}
        removeLabel={several ? t("jobFilterBar.removeAll", { name: group.name, count: group.chips.length }) : undefined}
        onRemove={(event) => {
          markRemoval(event.currentTarget);
          onFiltersChange((current) =>
            several ? removeFilterField(current, group.field) : removeFilterChip(current, group.chips[0])
          );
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
      {view === "all" ? (
        <Button
          ref={filtersButtonRef}
          variant="outlined"
          color="inherit"
          onClick={onToggleFilters}
          disabled={disabled}
          startIcon={<TuneIcon />}
          aria-expanded={filtersOpen}
          aria-controls={filtersOpen ? filtersPanelId : undefined}
          aria-label={count > 0 ? t("jobFilterBar.filtersActive", { count }) : t("jobFilterBar.filters")}
          sx={(theme) => ({
            ...toolbarButtonSx,
            // Pressed while the panel is open.
            ...(filtersOpen && { bgcolor: theme.palette.primary.soft, borderColor: theme.palette.primary.line }),
          })}
        >
          {t("jobFilterBar.filters")}
          {/* Not `endIcon`: its slot forces the icon font size (20px) onto the count. */}
          {count > 0 && (
            <Box component="span" sx={{ display: "inline-flex", ml: 1 }}>
              <CountBadge count={count} />
            </Box>
          )}
        </Button>
      ) : (
        keptForAll && (
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              flex: "1 1 auto",
              minWidth: 0
            }}>
            {t("jobFilterBar.keptForAll")}
          </Typography>
        )
      )}

      {count > 0 && (
        <Box
          component="ul"
          aria-label={t("jobFilterBar.activeFilters")}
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
                onFiltersChange(() => ({}));
              }}
              disabled={disabled}
              sx={{ whiteSpace: "nowrap" }}
            >
              {t("jobFilterBar.clearAll")}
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
              {t("jobFilterBar.groupTitle", { name: shownGroup.name })}
            </Typography>
            <Box component="ul" sx={{ ...listResetSx, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {shownValues.map(({ chip, value }) => (
                <Box component="li" key={chip.key} sx={{ maxWidth: "100%" }}>
                  <FilterPill
                    label={value}
                    removeLabel={t("jobFilterBar.remove", { label: chip.label })}
                    onRemove={(event) => removeFromPopover(event, chip)}
                    disabled={disabled}
                  />
                </Box>
              ))}
            </Box>
            <Button
              size="small"
              onClick={() => {
                // Focus goes to the group in the panel, not back to the chip.
                focusChipOnCloseRef.current = false;
                closePopover();
                onOpenFilters(shownGroup.category);
              }}
              sx={{ alignSelf: "flex-start", ml: -0.5 }}
            >
              {t("jobFilterBar.editInFilters")}
            </Button>
          </Box>
        )}
      </Popover>
    </Box>
  );
}
