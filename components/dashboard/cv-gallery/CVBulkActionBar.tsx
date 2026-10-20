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
  Divider,
  IconButton,
  Paper,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  ArchiveOutlined as ArchiveIcon,
  Close as CloseIcon,
  DeleteOutline as DeleteIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  LocalOfferOutlined as TagIcon,
  UnarchiveOutlined as UnarchiveIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { applicationsStayNote } from "../cv-management/cvCardShared";
import { bottomNavHeight } from "@/styles/theme";

/**
 * The dashboard's fixed controls over the bottom of the page
 * (app/dashboard/layout.tsx): below md the bottom navigation
 * (`bottomNavHeight`); below lg the 56px chat button, 16px from the right
 * and 16px above the navigation (phones) or the bottom (tablets).
 */
const CHAT_FAB_SIZE = 56;
const CHAT_FAB_INSET = 16;
/** Room the chat button takes from the right edge, with a gap. */
export const CHAT_FAB_CLEARANCE = CHAT_FAB_INSET + CHAT_FAB_SIZE + 16;
/** Extra bottom padding while the selection bar floats over the gallery, so it never hides the last row. */
export const SELECTION_BAR_CLEARANCE = 88;

/** Bottom padding (px per breakpoint) that keeps the last row clear of the navigation and the chat button. */
const BOTTOM_PADDING_PX = {
  xs: bottomNavHeight + CHAT_FAB_INSET + CHAT_FAB_SIZE + 8,
  sm: CHAT_FAB_INSET + CHAT_FAB_SIZE + 8,
  lg: 16,
} as const;

/** The gallery's bottom padding, with room for the selection bar while `selecting`. */
export const galleryBottomPadding = (selecting: boolean) =>
  Object.fromEntries(
    Object.entries(BOTTOM_PADDING_PX).map(([breakpoint, px]) => [
      breakpoint,
      `${px + (selecting ? SELECTION_BAR_CLEARANCE : 0)}px`,
    ])
  );

/** The gallery's bottom padding when nothing is selected (also used by the Applications page). */
export const GALLERY_BOTTOM_PADDING = galleryBottomPadding(false);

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

interface BarActionProps {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  /** Icon only (phones): the label moves to a tooltip and the accessible name. */
  compact: boolean;
  color?: "inherit" | "error";
}

function BarAction({ label, icon, onClick, disabled, compact, color = "inherit" }: BarActionProps) {
  if (compact) {
    return (
      <Tooltip title={label}>
        <span>
          <IconButton aria-label={label} onClick={onClick} disabled={disabled} color={color === "error" ? "error" : "default"}>
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }
  return (
    <Button size="small" color={color} startIcon={icon} onClick={onClick} disabled={disabled} sx={{ px: 1.25, whiteSpace: "nowrap" }}>
      {label}
    </Button>
  );
}

/**
 * CVBulkActionBar Component
 *
 * Floats over the bottom of the gallery while CVs are selected: Clear (the
 * cross), the count, Select all, then the actions for the selected CVs, with
 * Delete apart. Archive shows when one of them is not archived, Restore when
 * one is. On phones the actions are icons with tooltips. It keeps clear of
 * the dashboard's bottom navigation and chat button.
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
  const compact = useMediaQuery(theme.breakpoints.down("sm"));
  const anyArchived = selectedCvs.some((cv) => cv.status === CvStatus.ARCHIVED);
  const anyActive = selectedCvs.some((cv) => cv.status !== CvStatus.ARCHIVED);
  const action = { disabled, compact };

  return (
    <Box
      sx={{
        position: "absolute",
        left: { xs: 8, sm: 16 },
        right: { xs: `${CHAT_FAB_CLEARANCE}px`, lg: 16 },
        bottom: { xs: `${bottomNavHeight + 12}px`, md: 20 },
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 2,
      }}
    >
      <Paper
        role="toolbar"
        aria-label="Selected CVs"
        elevation={8}
        sx={{
          pointerEvents: "auto",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.5,
          maxWidth: "100%",
          pl: 0.5,
          pr: 1,
          py: 0.5,
          borderRadius: "16px",
          border: 1,
          borderColor: "divider",
          backgroundImage: "none",
        }}
      >
        <Tooltip title="Clear selection">
          <span>
            <IconButton aria-label="Clear selection" onClick={onClear} disabled={disabled}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Typography variant="subtitle2" component="span" sx={{ fontWeight: 600, whiteSpace: "nowrap", mr: 0.5 }}>
          {selectedCvs.length} selected
        </Typography>
        <Button size="small" onClick={onSelectAll} disabled={disabled} sx={{ whiteSpace: "nowrap" }}>
          Select all
        </Button>
        <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
        <BarAction label="Favorite" icon={<FavoriteIcon fontSize="small" />} onClick={onFavorite} {...action} />
        <BarAction label="Unfavorite" icon={<FavoriteBorderIcon fontSize="small" />} onClick={onUnfavorite} {...action} />
        <BarAction label="Tags" icon={<TagIcon fontSize="small" />} onClick={onTags} {...action} />
        {anyActive && <BarAction label="Archive" icon={<ArchiveIcon fontSize="small" />} onClick={onArchive} {...action} />}
        {anyArchived && (
          <BarAction label="Restore" icon={<UnarchiveIcon fontSize="small" />} onClick={onRestore} {...action} />
        )}
        <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
        <BarAction label="Delete" icon={<DeleteIcon fontSize="small" />} onClick={onDelete} color="error" {...action} />
      </Paper>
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
 * names, and that their applications stay, without a CV.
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
  const applicationCount = cvs.reduce((total, cv) => total + (cv.application_count ?? 0), 0);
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
          {applicationsStayNote(applicationCount, count)}
          {applicationCount > 0 && " "}You can&apos;t undo this.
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
