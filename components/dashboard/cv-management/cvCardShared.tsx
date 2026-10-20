"use client";

import React from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import { CvStatus } from "../cv-view/types/cv.types";

/**
 * Pieces shared by the CV List panel's CVCard and the All CVs gallery's
 * CVGalleryCard: one copy of the status colour, the date format, the
 * "More" menu and the single delete confirmation.
 */

/**
 * Get status color for badge
 */
export const getStatusColor = (
  status?: CvStatus
): "default" | "primary" | "success" | "warning" | "error" => {
  switch (status) {
    case CvStatus.FINALIZED:
      return "success";
    case CvStatus.DRAFT:
      return "warning";
    case CvStatus.PREVIEW_READY:
      return "primary";
    case CvStatus.ERROR:
      return "error";
    default:
      return "default";
  }
};

/**
 * Format date for display
 */
export const formatDate = (date: Date | string): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

interface CVCardMenuProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  /** Each optional item shows only when its handler is given. */
  onOpen?: () => void;
  onApplications?: () => void;
  onDuplicate: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onDelete: () => void;
}

/**
 * A CV card's "More" menu: Open, Applications, Duplicate, Archive or
 * Restore, Delete (the optional items only when their handler is given).
 */
export const CVCardMenu: React.FC<CVCardMenuProps> = ({
  anchorEl,
  onClose,
  onOpen,
  onApplications,
  onDuplicate,
  onArchive,
  onRestore,
  onDelete,
}) => (
  <Menu
    anchorEl={anchorEl}
    open={Boolean(anchorEl)}
    onClose={onClose}
    onClick={(e) => e.stopPropagation()}
  >
    {onOpen && <MenuItem onClick={onOpen}>Open</MenuItem>}
    {onApplications && (
      <MenuItem onClick={onApplications}>Applications</MenuItem>
    )}
    <MenuItem onClick={onDuplicate}>Duplicate</MenuItem>
    {onArchive && <MenuItem onClick={onArchive}>Archive</MenuItem>}
    {onRestore && <MenuItem onClick={onRestore}>Restore</MenuItem>}
    <MenuItem onClick={onDelete} sx={{ color: "error.main" }}>
      Delete
    </MenuItem>
  </Menu>
);

/**
 * What deleting CVs does to their applications, for a delete confirmation:
 * they stay on the Applications page, without the CV. Empty without any.
 */
export const applicationsStayNote = (applicationCount: number, cvCount = 1): string => {
  if (applicationCount <= 0) return "";
  const what = applicationCount === 1 ? "application stays" : `${applicationCount} applications stay`;
  return cvCount === 1
    ? `Its ${what} on the Applications page, without the CV.`
    : `Their ${what} on the Applications page, without a CV.`;
};

interface CVDeleteDialogProps {
  open: boolean;
  cvName?: string;
  /** The CV's applications (`application_count`), which stay without it. */
  applicationCount?: number;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation before deleting one CV
 */
export const CVDeleteDialog: React.FC<CVDeleteDialogProps> = ({
  open,
  cvName,
  applicationCount = 0,
  onCancel,
  onConfirm,
}) => (
  <Dialog open={open} onClose={onCancel} onClick={(e) => e.stopPropagation()}>
    <DialogTitle>Confirm Deletion</DialogTitle>
    <DialogContent>
      <Typography>
        Are you sure you want to delete the CV &quot;{cvName}&quot;?{" "}
        {applicationsStayNote(applicationCount)}
        {applicationCount > 0 && " "}This action cannot be undone.
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onCancel}>Cancel</Button>
      <Button onClick={onConfirm} color="error" variant="contained">
        Delete
      </Button>
    </DialogActions>
  </Dialog>
);
