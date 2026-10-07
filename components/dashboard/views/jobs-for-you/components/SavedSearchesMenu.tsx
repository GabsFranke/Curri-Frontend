"use client";

import React, { useState } from "react";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
} from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { getJobsErrorCode, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { SavedJobSearch } from "@/types/jobs.types";

/** `CreateSavedSearchRequest.name` limit. */
export const MAX_SAVED_SEARCH_NAME = 80;

export interface SavedSearchesMenuProps {
  savedSearches: SavedJobSearch[];
  /** False when there is nothing to save (no queries). */
  canSave: boolean;
  /** Name prefilled in the save dialog. */
  defaultName?: string;
  /** Saves the current search; same name overwrites. May reject (409 SAVED_SEARCHES_LIMIT). */
  onSave: (name: string) => Promise<void>;
  onLoad: (search: SavedJobSearch) => void;
  /** Opens the place where saved searches are managed (deleted), e.g. the Saved Searches tab. */
  onManage?: () => void;
  disabled?: boolean;
}

/**
 * Toolbar menu: save the current search, load a saved one, or go manage them.
 * Every action is its own menu item (no controls nested inside items), so the
 * whole menu works with the keyboard.
 */
export default function SavedSearchesMenu({
  savedSearches,
  canSave,
  defaultName = "",
  onSave,
  onLoad,
  onManage,
  disabled = false,
}: SavedSearchesMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const openSaveDialog = () => {
    setAnchor(null);
    setName(defaultName.slice(0, MAX_SAVED_SEARCH_NAME));
    setSaveError(null);
    setSaveOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(trimmed);
      setSaveOpen(false);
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
        <MenuItem onClick={openSaveDialog} disabled={!canSave}>
          <ListItemIcon>
            <SaveOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Save current search</ListItemText>
        </MenuItem>
        <Divider />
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

      <Dialog
        open={saveOpen}
        onClose={saving ? undefined : () => setSaveOpen(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="save-search-title"
      >
        <form onSubmit={handleSave}>
          <DialogTitle id="save-search-title">Save this search</DialogTitle>
          <DialogContent>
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
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSaveOpen(false)} disabled={saving}>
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
