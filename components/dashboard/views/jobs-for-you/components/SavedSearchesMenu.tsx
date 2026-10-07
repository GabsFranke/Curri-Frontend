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
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
} from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import ConfirmationDialog from "@/components/common/ConfirmationDialog";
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
  /** Called after the user confirms; the caller reports failures. */
  onDelete: (search: SavedJobSearch) => void;
  disabled?: boolean;
}

/** Toolbar menu: save the current search, load or delete a saved one. */
export default function SavedSearchesMenu({
  savedSearches,
  canSave,
  defaultName = "",
  onSave,
  onLoad,
  onDelete,
  disabled = false,
}: SavedSearchesMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavedJobSearch | null>(null);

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

  const confirmDelete = () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (target) onDelete(target);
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
            <IconButton
              edge="end"
              size="small"
              aria-label={`Delete saved search ${search.name}`}
              onClick={(event) => {
                event.stopPropagation();
                setAnchor(null);
                setPendingDelete(search);
              }}
              sx={{ ml: 1 }}
            >
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </MenuItem>
        ))}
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

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title="Delete saved search?"
        description={pendingDelete ? `"${pendingDelete.name}" will be removed.` : ""}
      />
    </>
  );
}
