"use client";

import React, { useEffect, useState } from "react";
import {
  IconButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Tooltip,
  useTheme,
} from "@mui/material";
import {
  Check as CheckIcon,
  ViewAgenda as GroupByIcon,
} from "@mui/icons-material";
import CVListFilters from "../cv-management/CVListFilters";
import { GalleryGroupBy } from "../cv-management/types";
import { CVGalleryState, useCVManagementStore } from "@/store/cvManagementStore";
import { GROUP_BY_LABELS } from "./groupCvs";

const GROUP_BY_OPTIONS = Object.keys(GROUP_BY_LABELS) as GalleryGroupBy[];

interface GroupByMenuProps {
  groupBy: GalleryGroupBy;
  onChange: (groupBy: GalleryGroupBy) => void;
}

function GroupByMenu({ groupBy, onChange }: GroupByMenuProps) {
  const theme = useTheme();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <Tooltip title={`Group by: ${GROUP_BY_LABELS[groupBy]}`}>
        <IconButton
          aria-label="Group by"
          aria-haspopup="menu"
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: theme.spacing(0.5),
            p: 1.2,
            "&:hover": { bgcolor: "action.hover", borderColor: "primary.main" },
          }}
        >
          <GroupByIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <ListSubheader sx={{ lineHeight: 2.5, fontWeight: 600 }}>Group by</ListSubheader>
        {GROUP_BY_OPTIONS.map((option) => (
          <MenuItem
            key={option}
            selected={option === groupBy}
            onClick={() => {
              onChange(option);
              setAnchor(null);
            }}
          >
            <ListItemIcon>
              {option === groupBy && <CheckIcon fontSize="small" />}
            </ListItemIcon>
            <ListItemText>{GROUP_BY_LABELS[option]}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

interface CVGalleryToolbarProps {
  gallery: CVGalleryState;
  availableTags: string[];
}

/**
 * CVGalleryToolbar Component
 *
 * The CV List panel's search, sort and filters (CVListFilters) bound to the
 * gallery's own state, plus the Group by menu. Search waits 300 ms like
 * the panel's.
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

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput, setSearchQuery]);

  return (
    <CVListFilters
      searchInput={searchInput}
      onSearchChange={setSearchInput}
      onClearSearch={() => {
        setSearchInput("");
        setSearchQuery("");
      }}
      selectedTags={filters.tags}
      onTagsChange={setTagFilter}
      availableTags={availableTags}
      selectedStatuses={filters.status}
      onStatusChange={setStatusFilter}
      showFavoritesOnly={filters.favorites}
      onFavoritesToggle={() => setFavoriteFilter(!filters.favorites)}
      sortBy={sortBy}
      sortOrder={sortOrder}
      onSortChange={(newSortBy) => setSorting(newSortBy, sortOrder)}
      onSortOrderToggle={() => setSorting(sortBy, sortOrder === "asc" ? "desc" : "asc")}
      endSlot={<GroupByMenu groupBy={groupBy} onChange={setGroupBy} />}
    />
  );
};

export default CVGalleryToolbar;
