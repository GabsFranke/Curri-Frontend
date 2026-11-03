"use client";

import React, { useEffect, useId, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Switch,
  Typography,
} from "@mui/material";
import {
  Check as CheckIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  Tune as TuneIcon,
} from "@mui/icons-material";
import Toolbar from "@/components/ui/Toolbar";
import type { SxProps, Theme } from "@mui/material/styles";
import { CvStatus } from "../cv-view/types/cv.types";
import { GalleryGroupBy, SortField, SortFields, SortOrder } from "../cv-management/types";
import { CVGalleryState, useCVManagementStore } from "@/store/cvManagementStore";
import { toolbarButtonSx } from "../views/jobs-for-you/components/SortMenuButton";
import FilterPill, { CountBadge } from "../views/jobs-for-you/components/FilterPill";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { GROUP_BY_LABELS } from "./groupCvs";

const SORT_LABELS: Record<SortField, string> = {
  [SortFields.UPDATED_AT]: "Last updated",
  [SortFields.CREATED_AT]: "Date created",
  [SortFields.CV_NAME]: "Name",
  [SortFields.APPLICATION_COUNT]: "Applications",
};

/** The two directions of each sort, in the words that fit it. */
const ORDER_LABELS: Record<SortField, Record<SortOrder, string>> = {
  [SortFields.UPDATED_AT]: { desc: "Newest first", asc: "Oldest first" },
  [SortFields.CREATED_AT]: { desc: "Newest first", asc: "Oldest first" },
  [SortFields.CV_NAME]: { asc: "A to Z", desc: "Z to A" },
  [SortFields.APPLICATION_COUNT]: { desc: "Most first", asc: "Fewest first" },
};

/** A sort's directions, its natural one first: names A to Z, dates and counts from the most. */
const naturalOrders = (field: SortField): SortOrder[] =>
  field === SortFields.CV_NAME ? ["asc", "desc"] : ["desc", "asc"];

/** The status chips: each one's statuses (an error reads as a draft); All is none, archived left out. */
const STATUS_CHIPS: readonly { value: string; label: string; statuses: CvStatus[] }[] = [
  { value: "all", label: "All", statuses: [] },
  { value: "draft", label: "Draft", statuses: [CvStatus.DRAFT, CvStatus.ERROR] },
  { value: "ready", label: "Ready", statuses: [CvStatus.PREVIEW_READY] },
  { value: "finalized", label: "Finalized", statuses: [CvStatus.FINALIZED] },
  { value: "archived", label: "Archived", statuses: [CvStatus.ARCHIVED] },
];

/** The chip a status filter shows as pressed (by its first status). */
const chipOf = (status: CvStatus[]) =>
  status.length === 0 ? "all" : (STATUS_CHIPS.find((chip) => chip.statuses.includes(status[0]))?.value ?? "all");

/** Group-bys in the View menu: None first, the default. */
const GROUP_BY_OPTIONS = (Object.keys(GROUP_BY_LABELS) as GalleryGroupBy[]).sort(
  (a, b) => Number(b === "none") - Number(a === "none")
);

const menuPaperSx = { ...jobsPaperSx, mt: 0.5, minWidth: 200 } as const;

export interface MenuButtonProps {
  label: string;
  /** The current choice after the label ("Sort: Last updated"); left out on phones to keep one row. */
  value: string;
  icon: React.ReactNode;
  menuLabel: string;
  children: (close: () => void) => React.ReactNode;
  /** On the button, after the toolbar button's own style. */
  sx?: SxProps<Theme>;
}

/** An outlined toolbar button (as on Jobs For You) that opens a menu. */
export function MenuButton({ label, value, icon, menuLabel, children, sx }: MenuButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const close = () => setAnchor(null);
  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        startIcon={icon}
        endIcon={<KeyboardArrowDownIcon />}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={[toolbarButtonSx, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        {/* One span: the Button is a flex box, and two children would read as two items. */}
        <span>
          {label}
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {`: ${value}`}
          </Box>
        </span>
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: menuPaperSx }, list: { "aria-label": menuLabel } }}
      >
        {children(close)}
      </Menu>
    </>
  );
}

/** A checked menu item (a check in front of the chosen value). */
export function ChoiceItem({ checked, label, onClick }: { checked: boolean; label: string; onClick: () => void }) {
  return (
    <MenuItem role="menuitemradio" aria-checked={checked} selected={checked} onClick={onClick}>
      <ListItemIcon>{checked && <CheckIcon fontSize="small" />}</ListItemIcon>
      <ListItemText>{label}</ListItemText>
    </MenuItem>
  );
}

/** A choice that toggles: the accent's soft tint while chosen (as the status chips), outlined otherwise. */
function ToggleChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <Chip
      size="small"
      label={label}
      clickable
      variant="outlined"
      aria-pressed={selected}
      onClick={onClick}
      sx={(theme) => ({
        maxWidth: "100%",
        color: selected ? "text.primary" : "text.secondary",
        ...(selected && {
          bgcolor: theme.palette.primary.soft,
          borderColor: theme.palette.primary.line,
          "&&:hover": { bgcolor: theme.palette.primary.soft },
        }),
      })}
    />
  );
}

/** One section of the View menu: a small heading over its chips. */
function ViewSection({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <Box role="group" aria-labelledby={headingId}>
      <Typography
        id={headingId}
        variant="caption"
        component="div"
        sx={{
          color: "text.secondary",
          fontWeight: 600,
          mb: 0.75
        }}>
        {title}
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>{children}</Box>
    </Box>
  );
}

interface CVGalleryToolbarProps {
  gallery: CVGalleryState;
  availableTags: string[];
}

/**
 * CVGalleryToolbar Component
 *
 * The gallery's search (name, job title or company; it waits 300 ms like the
 * panel's) and status chips (All, Draft, Ready, Finalized, Archived), then
 * one View menu with the sort, its order, the grouping, Favorites only and
 * the tags. Active favorite and tag filters show below as pills that remove
 * them one by one.
 */
const CVGalleryToolbar: React.FC<CVGalleryToolbarProps> = ({ gallery, availableTags }) => {
  const setSearchQuery = useCVManagementStore((state) => state.setGallerySearchQuery);
  const setTagFilter = useCVManagementStore((state) => state.setGalleryTagFilter);
  const setFavoriteFilter = useCVManagementStore((state) => state.setGalleryFavoriteFilter);
  const setStatusFilter = useCVManagementStore((state) => state.setGalleryStatusFilter);
  const setSorting = useCVManagementStore((state) => state.setGallerySorting);
  const setGroupBy = useCVManagementStore((state) => state.setGalleryGroupBy);
  const { filters, sortBy, sortOrder, groupBy } = gallery;

  const [searchInput, setSearchInput] = useState(filters.searchQuery);
  const [viewAnchor, setViewAnchor] = useState<HTMLElement | null>(null);
  const viewId = useId();

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput, setSearchQuery]);

  // The status has its chips; the View menu holds the other filters.
  const activeCount = filters.tags.length + (filters.favorites ? 1 : 0);
  const toggleTag = (tag: string) =>
    setTagFilter(filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag]);
  const clearFilters = () => {
    setTagFilter([]);
    setFavoriteFilter(false);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Toolbar
        search={{
          value: searchInput,
          onChange: setSearchInput,
          placeholder: "Search by name, job title or company",
          label: "Search CVs",
          // Clearing doesn't wait for the 300 ms.
          onClear: () => {
            setSearchInput("");
            setSearchQuery("");
          },
        }}
        filters={{
          label: "Status",
          options: STATUS_CHIPS.map(({ value, label }) => ({ value, label })),
          value: chipOf(filters.status),
          onChange: (value) => setStatusFilter(STATUS_CHIPS.find((chip) => chip.value === value)?.statuses ?? []),
        }}
      >
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<TuneIcon />}
          aria-haspopup="dialog"
          aria-expanded={Boolean(viewAnchor)}
          aria-controls={viewAnchor ? viewId : undefined}
          aria-label={activeCount > 0 ? `View, ${activeCount} ${activeCount === 1 ? "filter" : "filters"} on` : "View"}
          onClick={(event) => setViewAnchor(event.currentTarget)}
          sx={[toolbarButtonSx, { ml: "auto" }]}
        >
          View
          {activeCount > 0 && (
            <Box component="span" sx={{ display: "inline-flex", ml: 1 }}>
              <CountBadge count={activeCount} />
            </Box>
          )}
        </Button>
      </Toolbar>

      {activeCount > 0 && (
        <Box
          component="ul"
          aria-label="Active filters"
          sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}
        >
          {filters.favorites && (
            <li>
              <FilterPill label="Favorites" onRemove={() => setFavoriteFilter(false)} />
            </li>
          )}
          {filters.tags.map((tag) => (
            <li key={`tag:${tag}`}>
              <FilterPill label={`Tag: ${tag}`} removeLabel={`Remove tag ${tag}`} onRemove={() => toggleTag(tag)} />
            </li>
          ))}
          <li>
            <Button size="small" onClick={clearFilters}>
              Clear all
            </Button>
          </li>
        </Box>
      )}

      <Popover
        id={viewId}
        open={Boolean(viewAnchor)}
        anchorEl={viewAnchor}
        onClose={() => setViewAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "View",
            sx: { ...jobsPaperSx, mt: 1, p: 2, width: 340, maxWidth: "calc(100% - 32px)" },
          },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <ViewSection title="Sort by">
            {(Object.keys(SORT_LABELS) as SortField[]).map((field) => (
              <ToggleChip
                key={field}
                label={SORT_LABELS[field]}
                selected={field === sortBy}
                // A new sort starts in its natural direction: newest, A to Z, most.
                onClick={() => field !== sortBy && setSorting(field, naturalOrders(field)[0])}
              />
            ))}
          </ViewSection>
          <ViewSection title="Order">
            {naturalOrders(sortBy).map((order) => (
              <ToggleChip
                key={order}
                label={ORDER_LABELS[sortBy][order]}
                selected={order === sortOrder}
                onClick={() => setSorting(sortBy, order)}
              />
            ))}
          </ViewSection>
          <ViewSection title="Group by">
            {GROUP_BY_OPTIONS.map((option) => (
              <ToggleChip
                key={option}
                label={GROUP_BY_LABELS[option]}
                selected={option === groupBy}
                onClick={() => setGroupBy(option)}
              />
            ))}
          </ViewSection>
          <Divider />
          <FormControlLabel
            control={<Switch checked={filters.favorites} onChange={() => setFavoriteFilter(!filters.favorites)} />}
            label="Favorites only"
            sx={{ m: 0, justifyContent: "space-between" }}
            labelPlacement="start"
          />
          <ViewSection title="Tags">
            {availableTags.length > 0 ? (
              availableTags.map((tag) => (
                <ToggleChip key={tag} label={tag} selected={filters.tags.includes(tag)} onClick={() => toggleTag(tag)} />
              ))
            ) : (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                No tags yet. Select CVs and use Tags to add some.
              </Typography>
            )}
          </ViewSection>
          {activeCount > 0 && (
            <Button size="small" onClick={clearFilters} sx={{ alignSelf: "flex-start", ml: -0.5 }}>
              Clear filters
            </Button>
          )}
        </Box>
      </Popover>
    </Box>
  );
};

export default CVGalleryToolbar;
