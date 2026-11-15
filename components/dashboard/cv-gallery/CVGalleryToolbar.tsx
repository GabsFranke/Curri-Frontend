"use client";

import { useTranslations } from "next-intl";
import React, { useEffect, useId, useState } from "react";
import {
  Box,
  Button,
  Divider,
  FormControlLabel,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Switch,
  Typography,
} from "@mui/material";
import {
  Check as CheckIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
} from "@mui/icons-material";
import Toolbar from "@/components/ui/Toolbar";
import ViewMenu, { ToggleChip, ViewSection } from "@/components/ui/ViewMenu";
import type { SxProps, Theme } from "@mui/material/styles";
import { CvStatus } from "../cv-view/types/cv.types";
import { SortField, SortFields, SortOrder } from "../cv-management/types";
import { CVGalleryState, useCVManagementStore } from "@/store/cvManagementStore";
import { toolbarButtonSx } from "../views/jobs-for-you/components/SortMenuButton";
import FilterPill from "../views/jobs-for-you/components/FilterPill";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { GROUP_BY_OPTIONS } from "./groupCvs";

/** The key of each sort's name in `cv.galleryToolbar.sortFields`. */
const SORT_LABELS = {
  [SortFields.UPDATED_AT]: "updatedAt",
  [SortFields.CREATED_AT]: "createdAt",
  [SortFields.CV_NAME]: "name",
  [SortFields.APPLICATION_COUNT]: "applications",
} as const satisfies Record<SortField, string>;

type SortOrderLabel = "newest" | "oldest" | "nameAsc" | "nameDesc" | "mostFirst" | "fewestFirst";

/** The two directions of each sort, in the words that fit it (the keys of `cv.galleryToolbar.sortOrders`). */
const ORDER_LABELS: Record<SortField, Record<SortOrder, SortOrderLabel>> = {
  [SortFields.UPDATED_AT]: { desc: "newest", asc: "oldest" },
  [SortFields.CREATED_AT]: { desc: "newest", asc: "oldest" },
  [SortFields.CV_NAME]: { asc: "nameAsc", desc: "nameDesc" },
  [SortFields.APPLICATION_COUNT]: { desc: "mostFirst", asc: "fewestFirst" },
};

/** A sort's directions, its natural one first: names A to Z, dates and counts from the most. */
const naturalOrders = (field: SortField): SortOrder[] =>
  field === SortFields.CV_NAME ? ["asc", "desc"] : ["desc", "asc"];

/** The status chips: each one's statuses (an error reads as a draft); All is none, archived left out. */
const STATUS_CHIPS: readonly { value: "all" | "draft" | "ready" | "finalized" | "archived"; statuses: CvStatus[] }[] = [
  { value: "all", statuses: [] },
  { value: "draft", statuses: [CvStatus.DRAFT, CvStatus.ERROR] },
  { value: "ready", statuses: [CvStatus.PREVIEW_READY] },
  { value: "finalized", statuses: [CvStatus.FINALIZED] },
  { value: "archived", statuses: [CvStatus.ARCHIVED] },
];

/** The chip a status filter shows as pressed (by its first status). */
const chipOf = (status: CvStatus[]) =>
  status.length === 0 ? "all" : (STATUS_CHIPS.find((chip) => chip.statuses.includes(status[0]))?.value ?? "all");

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
  const t = useTranslations("cv.galleryToolbar");
  const tGroups = useTranslations("cv.gallery.groupBy");
  const setSearchQuery = useCVManagementStore((state) => state.setGallerySearchQuery);
  const setTagFilter = useCVManagementStore((state) => state.setGalleryTagFilter);
  const setFavoriteFilter = useCVManagementStore((state) => state.setGalleryFavoriteFilter);
  const setStatusFilter = useCVManagementStore((state) => state.setGalleryStatusFilter);
  const setSorting = useCVManagementStore((state) => state.setGallerySorting);
  const setGroupBy = useCVManagementStore((state) => state.setGalleryGroupBy);
  const { filters, sortBy, sortOrder, groupBy } = gallery;

  const [searchInput, setSearchInput] = useState(filters.searchQuery);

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
          placeholder: t("searchPlaceholder"),
          label: t("searchLabel"),
          // Clearing doesn't wait for the 300 ms.
          onClear: () => {
            setSearchInput("");
            setSearchQuery("");
          },
        }}
        filters={{
          label: t("statusLabel"),
          options: STATUS_CHIPS.map(({ value }) => ({ value, label: t(`statusChips.${value}`) })),
          value: chipOf(filters.status),
          onChange: (value) => setStatusFilter(STATUS_CHIPS.find((chip) => chip.value === value)?.statuses ?? []),
        }}
      >
        <ViewMenu activeCount={activeCount} onClear={clearFilters}>
          <ViewSection title={t("sortBy")}>
            {(Object.keys(SORT_LABELS) as SortField[]).map((field) => (
              <ToggleChip
                key={field}
                label={t(`sortFields.${SORT_LABELS[field]}`)}
                selected={field === sortBy}
                // A new sort starts in its natural direction: newest, A to Z, most.
                onClick={() => field !== sortBy && setSorting(field, naturalOrders(field)[0])}
              />
            ))}
          </ViewSection>
          <ViewSection title={t("order")}>
            {naturalOrders(sortBy).map((order) => (
              <ToggleChip
                key={order}
                label={t(`sortOrders.${ORDER_LABELS[sortBy][order]}`)}
                selected={order === sortOrder}
                onClick={() => setSorting(sortBy, order)}
              />
            ))}
          </ViewSection>
          <ViewSection title={t("groupBy")}>
            {GROUP_BY_OPTIONS.map((option) => (
              <ToggleChip
                key={option}
                label={tGroups(option)}
                selected={option === groupBy}
                onClick={() => setGroupBy(option)}
              />
            ))}
          </ViewSection>
          <Divider />
          <FormControlLabel
            control={<Switch checked={filters.favorites} onChange={() => setFavoriteFilter(!filters.favorites)} />}
            label={t("favoritesOnly")}
            sx={{ m: 0, justifyContent: "space-between" }}
            labelPlacement="start"
          />
          <ViewSection title={t("tags")}>
            {availableTags.length > 0 ? (
              availableTags.map((tag) => (
                <ToggleChip key={tag} label={tag} selected={filters.tags.includes(tag)} onClick={() => toggleTag(tag)} />
              ))
            ) : (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("noTags")}
              </Typography>
            )}
          </ViewSection>
        </ViewMenu>
      </Toolbar>

      {activeCount > 0 && (
        <Box
          component="ul"
          aria-label={t("activeFilters")}
          sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}
        >
          {filters.favorites && (
            <li>
              <FilterPill label={t("favorites")} removeLabel={t("removeFilter", { label: t("favorites") })} onRemove={() => setFavoriteFilter(false)} />
            </li>
          )}
          {filters.tags.map((tag) => (
            <li key={`tag:${tag}`}>
              <FilterPill label={t("tagFilter", { tag })} removeLabel={t("removeTag", { tag })} onRemove={() => toggleTag(tag)} />
            </li>
          ))}
          <li>
            <Button size="small" onClick={clearFilters}>
              {t("clearAll")}
            </Button>
          </li>
        </Box>
      )}
    </Box>
  );
};

export default CVGalleryToolbar;
