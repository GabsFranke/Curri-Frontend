"use client";

import React, { useState } from "react";
import { Button, Divider, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import type { SavedJobSearch } from "@/types/jobs.types";

export interface SavedSearchesMenuProps {
  savedSearches: SavedJobSearch[];
  onLoad: (search: SavedJobSearch) => void;
  /** Opens the place where saved searches are managed (deleted), e.g. the Saved Searches tab. */
  onManage?: () => void;
  disabled?: boolean;
}

/**
 * "Saved searches" menu next to Save search (D4): run a saved search, or go
 * manage them. Every action is its own menu item (no controls nested inside
 * items), so the whole menu works with the keyboard.
 */
export default function SavedSearchesMenu({ savedSearches, onLoad, onManage, disabled = false }: SavedSearchesMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <Button
        variant="outlined"
        onClick={(event) => setAnchor(event.currentTarget)}
        disabled={disabled}
        startIcon={<BookmarksOutlinedIcon />}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
      >
        Saved searches
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {savedSearches.length === 0 && (
          <MenuItem disabled>
            <ListItemText>No saved searches yet</ListItemText>
          </MenuItem>
        )}
        {savedSearches.map((search) => (
          <MenuItem
            key={search.id}
            onClick={() => {
              setAnchor(null);
              onLoad(search);
            }}
          >
            <ListItemText
              primary={search.name}
              secondary={search.queries.join(", ")}
              slotProps={{ secondary: { noWrap: true, sx: { maxWidth: 260 } } }}
            />
          </MenuItem>
        ))}
        {onManage && savedSearches.length > 0 && [
          <Divider key="manage-divider" />,
          <MenuItem
            key="manage"
            onClick={() => {
              setAnchor(null);
              onManage();
            }}
          >
            <ListItemIcon>
              <ManageSearchIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Manage saved searches</ListItemText>
          </MenuItem>,
        ]}
      </Menu>
    </>
  );
}
