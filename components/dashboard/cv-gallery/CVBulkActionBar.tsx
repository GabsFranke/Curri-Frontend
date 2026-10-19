"use client";

import React, { useId } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
  useTheme,
} from "@mui/material";
import {
  Archive as ArchiveIcon,
  Delete as DeleteIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  LocalOffer as TagIcon,
  Unarchive as UnarchiveIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";

interface CVBulkActionBarProps {
  selectedCvs: CvMetadata[];
  /** A bulk request runs: every button waits for it. */
  disabled: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onFavorite: () => void;
  onUnfavorite: () => void;
  onTags: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

/**
 * CVBulkActionBar Component
 *
 * Shown at the bottom of the gallery while CVs are selected: the count,
 * Select all, Clear, and the actions for the selected CVs. Archive shows
 * when one of them is not archived, Restore when one is.
 */
const CVBulkActionBar: React.FC<CVBulkActionBarProps> = ({
  selectedCvs,
  disabled,
  onSelectAll,
  onClear,
  onFavorite,
  onUnfavorite,
  onTags,
  onArchive,
  onRestore,
  onDelete,
}) => {
  const theme = useTheme();
  const anyArchived = selectedCvs.some((cv) => cv.status === CvStatus.ARCHIVED);
  const anyActive = selectedCvs.some((cv) => cv.status !== CvStatus.ARCHIVED);

  return (
    <Box
      role="toolbar"
      aria-label="Selected CVs"
      sx={{
        position: "sticky",
        bottom: 0,
        zIndex: 1,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1,
        px: { xs: 2, sm: 3 },
        py: 1,
        borderTop: `1px solid ${theme.palette.divider}`,
        bgcolor: "background.paper",
        boxShadow: theme.shadows[8],
      }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 600, mr: 1 }}>
        {selectedCvs.length} selected
      </Typography>
      <Button size="small" onClick={onSelectAll} disabled={disabled}>
        Select all
      </Button>
      <Button size="small" onClick={onClear} disabled={disabled}>
        Clear
      </Button>
      <Box sx={{ flex: 1, minWidth: 8 }} />
      <Button size="small" startIcon={<FavoriteIcon />} onClick={onFavorite} disabled={disabled}>
        Favorite
      </Button>
      <Button size="small" startIcon={<FavoriteBorderIcon />} onClick={onUnfavorite} disabled={disabled}>
        Unfavorite
      </Button>
      <Button size="small" startIcon={<TagIcon />} onClick={onTags} disabled={disabled}>
        Tags...
      </Button>
      {anyActive && (
        <Button size="small" startIcon={<ArchiveIcon />} onClick={onArchive} disabled={disabled}>
          Archive
        </Button>
      )}
      {anyArchived && (
        <Button size="small" startIcon={<UnarchiveIcon />} onClick={onRestore} disabled={disabled}>
          Restore
        </Button>
      )}
      <Button
        size="small"
        color="error"
        startIcon={<DeleteIcon />}
        onClick={onDelete}
        disabled={disabled}
      >
        Delete
      </Button>
    </Box>
  );
};

/** How many names the delete confirmation lists before "and N more". */
const LISTED_NAMES = 5;

interface CVBulkDeleteDialogProps {
  open: boolean;
  cvs: CvMetadata[];
  running: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation before deleting the selected CVs: the count, up to five
 * names, and that their applications go too, for good.
 */
export const CVBulkDeleteDialog: React.FC<CVBulkDeleteDialogProps> = ({
  open,
  cvs,
  running,
  onCancel,
  onConfirm,
}) => {
  const titleId = useId();
  const count = cvs.length;
  const more = count - LISTED_NAMES;

  return (
    <Dialog open={open} onClose={running ? undefined : onCancel} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>
        Delete {count} {count === 1 ? "CV" : "CVs"}?
      </DialogTitle>
      <DialogContent>
        <Box component="ul" sx={{ m: 0, mb: 1.5, pl: 2.5 }}>
          {cvs.slice(0, LISTED_NAMES).map((cv) => (
            <Typography component="li" variant="body2" key={cv.id}>
              {cv.cv_name || "Untitled CV"}
            </Typography>
          ))}
          {more > 0 && (
            <Typography component="li" variant="body2" color="text.secondary">
              and {more} more
            </Typography>
          )}
        </Box>
        <DialogContentText>
          {count === 1 ? "Its" : "Their"} applications are deleted too. You
          can&apos;t undo this.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={running}>
          Cancel
        </Button>
        <Button onClick={onConfirm} color="error" variant="contained" disabled={running}>
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CVBulkActionBar;
