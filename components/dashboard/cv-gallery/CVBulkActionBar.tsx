"use client";

import React, { useId } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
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
  KeyboardArrowDown as KeyboardArrowDownIcon,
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
  /** A bulk request runs: the bar shows it and every button waits for it. */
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

export interface BarActionProps {
  label: string;
  icon: React.ReactNode;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  disabled: boolean;
  /** Icon only (phones): the label moves to a tooltip and the accessible name. */
  compact: boolean;
  color?: "inherit" | "error";
  /** The menu it opens: its id and whether it is open. */
  menu?: { id: string; open: boolean };
  /** The button, e.g. to bring focus back to it. */
  buttonRef?: React.Ref<HTMLButtonElement>;
}

/** An action of a selection bar: a small text button, or on phones an icon with a tooltip. */
export function BarAction({ label, icon, onClick, disabled, compact, color = "inherit", menu, buttonRef }: BarActionProps) {
  const menuProps = menu && {
    "aria-haspopup": "menu" as const,
    "aria-expanded": menu.open,
    "aria-controls": menu.open ? menu.id : undefined,
  };
  if (compact) {
    return (
      <Tooltip title={label}>
        <span>
          <IconButton
            ref={buttonRef}
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            color={color === "error" ? "error" : "default"}
            {...menuProps}
          >
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }
  return (
    <Button
      ref={buttonRef}
      size="small"
      color={color}
      startIcon={icon}
      endIcon={menu ? <KeyboardArrowDownIcon /> : undefined}
      onClick={onClick}
      disabled={disabled}
      {...menuProps}
      sx={{ px: 1.25, whiteSpace: "nowrap" }}
    >
      {label}
    </Button>
  );
}

/** A selection bar's actions are icons on phones. */
export function useCompactBar() {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down("sm"));
}

export interface BulkActionBarProps {
  /** The toolbar's accessible name, e.g. "Selected CVs". */
  label: string;
  count: number;
  /** A bulk request runs: every button waits for it. */
  disabled: boolean;
  /** Shows that a request runs: a thin line moving along the bar's bottom. */
  busy?: boolean;
  onClear: () => void;
  /** Offers "Select all" after the count. */
  onSelectAll?: () => void;
  /** The actions (`BarAction`s), after a divider. */
  children: React.ReactNode;
}

/**
 * BulkActionBar Component
 *
 * A selection bar, floating over the bottom of its page (the nearest
 * positioned box) while items are selected: Clear (the cross), the count,
 * Select all when offered, then the actions. It keeps clear of the
 * dashboard's bottom navigation and chat button.
 */
export function BulkActionBar({ label, count, disabled, busy = false, onClear, onSelectAll, children }: BulkActionBarProps) {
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
        aria-label={label}
        aria-busy={busy || undefined}
        elevation={8}
        sx={{
          position: "relative",
          overflow: "hidden",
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
          {count} selected
        </Typography>
        {onSelectAll && (
          <Button size="small" onClick={onSelectAll} disabled={disabled} sx={{ whiteSpace: "nowrap" }}>
            Select all
          </Button>
        )}
        <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
        {children}
        {busy && <LinearProgress aria-hidden sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2 }} />}
      </Paper>
    </Box>
  );
}

/**
 * CVBulkActionBar Component
 *
 * The gallery's selection bar (`BulkActionBar`): the actions for the
 * selected CVs, with Delete apart. Archive shows when one of them is not
 * archived, Restore when one is. On phones the actions are icons with
 * tooltips. While a request runs it shows progress and every button waits.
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
  const compact = useCompactBar();
  const anyArchived = selectedCvs.some((cv) => cv.status === CvStatus.ARCHIVED);
  const anyActive = selectedCvs.some((cv) => cv.status !== CvStatus.ARCHIVED);
  const action = { disabled, compact };

  return (
    <BulkActionBar
      label="Selected CVs"
      count={selectedCvs.length}
      disabled={disabled}
      busy={disabled}
      onClear={onClear}
      onSelectAll={onSelectAll}
    >
      <BarAction label="Favorite" icon={<FavoriteIcon fontSize="small" />} onClick={onFavorite} {...action} />
      <BarAction label="Unfavorite" icon={<FavoriteBorderIcon fontSize="small" />} onClick={onUnfavorite} {...action} />
      <BarAction label="Tags" icon={<TagIcon fontSize="small" />} onClick={onTags} {...action} />
      {anyActive && <BarAction label="Archive" icon={<ArchiveIcon fontSize="small" />} onClick={onArchive} {...action} />}
      {anyArchived && (
        <BarAction label="Restore" icon={<UnarchiveIcon fontSize="small" />} onClick={onRestore} {...action} />
      )}
      <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
      <BarAction label="Delete" icon={<DeleteIcon fontSize="small" />} onClick={onDelete} color="error" {...action} />
    </BulkActionBar>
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
 * names, and that their applications stay, without a CV. While the delete
 * runs its Delete button says so, with a spinner, and the dialog waits.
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
        <Button
          onClick={onConfirm}
          color="error"
          variant="contained"
          disabled={running}
          startIcon={running ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {running ? "Deleting..." : "Delete"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CVBulkActionBar;
