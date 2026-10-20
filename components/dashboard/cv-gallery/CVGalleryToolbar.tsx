"use client";

import React, { useEffect, useId, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import {
  Check as CheckIcon,
  Clear as ClearIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  Search as SearchIcon,
  Sort as SortIcon,
  Tune as TuneIcon,
  ViewAgendaOutlined as GroupIcon,
} from "@mui/icons-material";
import { CvStatus } from "../cv-view/types/cv.types";
import { GalleryGroupBy, SortField, SortFields, SortOrder } from "../cv-management/types";
import { CVGalleryState, useCVManagementStore } from "@/store/cvManagementStore";
import { toolbarButtonSx } from "../views/jobs-for-you/components/SortMenuButton";
import FilterPill, { CountBadge } from "../views/jobs-for-you/components/FilterPill";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { GROUP_BY_LABELS, STATUS_LABELS } from "./groupCvs";

const GROUP_BY_OPTIONS = Object.keys(GROUP_BY_LABELS) as GalleryGroupBy[];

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

/** Statuses offered as filters, in the order a CV goes through them. */
const STATUS_FILTERS: readonly CvStatus[] = [
  CvStatus.DRAFT,
  CvStatus.PREVIEW_READY,
  CvStatus.FINALIZED,
  CvStatus.ERROR,
  CvStatus.ARCHIVED,
];

const menuPaperSx = { ...jobsPaperSx, mt: 0.5, minWidth: 200 } as const;

export interface MenuButtonProps {
  label: string;
  /** The current choice after the label ("Sort: Last updated"); left out on phones to keep one row. */
  value: string;
  icon: React.ReactNode;
  menuLabel: string;
  children: (close: () => void) => React.ReactNode;
}

/** An outlined toolbar button (as on Jobs For You) that opens a menu. */
export function MenuButton({ label, value, icon, menuLabel, children }: MenuButtonProps) {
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
        sx={toolbarButtonSx}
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

/** A filter value that toggles: filled while it filters, outlined otherwise. */
function ToggleChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <Chip
      size="small"
      label={label}
      clickable
      color={selected ? "primary" : "default"}
      variant={selected ? "filled" : "outlined"}
      aria-pressed={selected}
      onClick={onClick}
      sx={{ maxWidth: "100%" }}
    />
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
 * panel's), then labeled buttons in the Jobs For You style: Filters (a popover
 * with favorites, status and tags), Sort and Group. Active filters show below
 * as pills that remove them one by one.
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
  const [filtersAnchor, setFiltersAnchor] = useState<HTMLElement | null>(null);
  const filtersId = useId();

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput, setSearchQuery]);

  const activeCount = filters.status.length + filters.tags.length + (filters.favorites ? 1 : 0);
  const toggleStatus = (status: CvStatus) =>
    setStatusFilter(
      filters.status.includes(status) ? filters.status.filter((item) => item !== status) : [...filters.status, status]
    );
  const toggleTag = (tag: string) =>
    setTagFilter(filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag]);
  const clearFilters = () => {
    setStatusFilter([]);
    setTagFilter([]);
    setFavoriteFilter(false);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <TextField
          size="small"
          placeholder="Search by name, job title or company"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          slotProps={{
            htmlInput: { "aria-label": "Search CVs" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: searchInput ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchInput("");
                      setSearchQuery("");
                    }}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
          sx={{ flex: "1 1 260px", maxWidth: { sm: 420 }, "& .MuiInputBase-root": { height: 36 } }}
        />

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, ml: { sm: "auto" } }}>
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<TuneIcon />}
            aria-haspopup="dialog"
            aria-expanded={Boolean(filtersAnchor)}
            aria-controls={filtersAnchor ? filtersId : undefined}
            aria-label={activeCount > 0 ? `Filters, ${activeCount} active` : "Filters"}
            onClick={(event) => setFiltersAnchor(event.currentTarget)}
            sx={toolbarButtonSx}
          >
            Filters
            {activeCount > 0 && (
              <Box component="span" sx={{ display: "inline-flex", ml: 1 }}>
                <CountBadge count={activeCount} />
              </Box>
            )}
          </Button>

          <MenuButton label="Sort" value={SORT_LABELS[sortBy]} icon={<SortIcon />} menuLabel="Sort CVs">
            {(close) => [
              ...(Object.keys(SORT_LABELS) as SortField[]).map((field) => (
                <ChoiceItem
                  key={field}
                  checked={field === sortBy}
                  label={SORT_LABELS[field]}
                  onClick={() => {
                    // A new sort starts in its natural direction: newest, A to Z, most.
                    if (field !== sortBy) setSorting(field, naturalOrders(field)[0]);
                    close();
                  }}
                />
              )),
              <Divider key="divider" />,
              ...naturalOrders(sortBy).map((order) => (
                  <ChoiceItem
                    key={order}
                    checked={order === sortOrder}
                    label={ORDER_LABELS[sortBy][order]}
                    onClick={() => {
                      setSorting(sortBy, order);
                      close();
                    }}
                  />
                )),
            ]}
          </MenuButton>

          <MenuButton label="Group" value={GROUP_BY_LABELS[groupBy]} icon={<GroupIcon />} menuLabel="Group CVs by">
            {(close) =>
              GROUP_BY_OPTIONS.map((option) => (
                <ChoiceItem
                  key={option}
                  checked={option === groupBy}
                  label={GROUP_BY_LABELS[option]}
                  onClick={() => {
                    setGroupBy(option);
                    close();
                  }}
                />
              ))
            }
          </MenuButton>
        </Box>
      </Box>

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
          {filters.status.map((status) => (
            <li key={status}>
              <FilterPill label={STATUS_LABELS[status] ?? status} onRemove={() => toggleStatus(status)} />
            </li>
          ))}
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
        id={filtersId}
        open={Boolean(filtersAnchor)}
        anchorEl={filtersAnchor}
        onClose={() => setFiltersAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Filters",
            sx: { ...jobsPaperSx, mt: 1, p: 2, width: 340, maxWidth: "calc(100% - 32px)" },
          },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <FormControlLabel
            control={<Switch checked={filters.favorites} onChange={() => setFavoriteFilter(!filters.favorites)} />}
            label="Favorites only"
            sx={{ m: 0, justifyContent: "space-between" }}
            labelPlacement="start"
          />
          <Box role="group" aria-labelledby={`${filtersId}-status`}>
            <Typography id={`${filtersId}-status`} variant="subtitle2" sx={{ mb: 1 }}>
              Status
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {STATUS_FILTERS.map((status) => (
                <ToggleChip
                  key={status}
                  label={STATUS_LABELS[status]}
                  selected={filters.status.includes(status)}
                  onClick={() => toggleStatus(status)}
                />
              ))}
            </Box>
          </Box>
          <Box role="group" aria-labelledby={`${filtersId}-tags`}>
            <Typography id={`${filtersId}-tags`} variant="subtitle2" sx={{ mb: 1 }}>
              Tags
            </Typography>
            {availableTags.length > 0 ? (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                {availableTags.map((tag) => (
                  <ToggleChip key={tag} label={tag} selected={filters.tags.includes(tag)} onClick={() => toggleTag(tag)} />
                ))}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No tags yet. Select CVs and use Tags to add some.
              </Typography>
            )}
          </Box>
          {activeCount > 0 && (
            <Button size="small" onClick={clearFilters} sx={{ alignSelf: "flex-start", ml: -0.5 }}>
              Clear all
            </Button>
          )}
        </Box>
      </Popover>
    </Box>
  );
};

export default CVGalleryToolbar;
