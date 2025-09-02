"use client";

import React, { useState } from "react";
import {
  Box,
  IconButton,
  Tooltip,
  CircularProgress,
  Menu,
  MenuItem,
  ListItemIcon,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
  useTheme,
} from "@mui/material";
import { stylePatterns } from "@/styles/themeUtils";
import {
  CheckCircleOutline,
  Download,
  FavoriteBorder,
  Favorite,
  MoreVert,
  FileCopy,
  Archive,
  Delete,
} from "@mui/icons-material";
import { CvStatus, CvWithTemplate } from "./types/cv.types";
interface CVPreviewActionBarProps {
  cvData: CvWithTemplate;
  onFinalize: () => Promise<void>;
  onDownload: () => Promise<void>;
  onToggleFavorite: () => Promise<void>;
  onDuplicate: () => Promise<void>;
  onArchive: () => Promise<void>;
  onDelete: () => Promise<void>;
  isFinalizing: boolean;
  isPerformingAction: boolean;
}

export const CVPreviewActionBar: React.FC<CVPreviewActionBarProps> = ({
  cvData,
  onFinalize,
  onDownload,
  onToggleFavorite,
  onDuplicate,
  onArchive,
  onDelete,
  isFinalizing,
  isPerformingAction,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const open = Boolean(anchorEl);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = async (action: () => Promise<void>) => {
    await action();
    handleMenuClose();
  };

  const handleDeleteClick = () => {
    setDeleteDialogOpen(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    await onDelete();
    setDeleteDialogOpen(false);
  };

  const theme = useTheme();

  return (
    <>
      <Box
        sx={{
          justifyContent: "flex-end",
          p: 1,
          ...stylePatterns.header(theme),
        }}
      >
        {cvData.status !== CvStatus.FINALIZED && (
          <Tooltip title="Finalize & Generate PDF">
            <IconButton
              onClick={onFinalize}
              disabled={isFinalizing || isPerformingAction}
            >
              {isFinalizing ? (
                <CircularProgress size={24} />
              ) : (
                <CheckCircleOutline />
              )}
            </IconButton>
          </Tooltip>
        )}

        {cvData.status === CvStatus.FINALIZED && (
          <Tooltip title="Download PDF">
            <IconButton onClick={() => handleAction(onDownload)}>
              <Download />
            </IconButton>
          </Tooltip>
        )}

        <Tooltip
          title={
            cvData.is_favorite ? "Remove from Favorites" : "Add to Favorites"
          }
        >
          <IconButton
            onClick={() => handleAction(onToggleFavorite)}
            disabled={isPerformingAction}
          >
            {cvData.is_favorite ? (
              <Favorite color="error" />
            ) : (
              <FavoriteBorder />
            )}
          </IconButton>
        </Tooltip>

        <Tooltip title="More Actions">
          <IconButton onClick={handleMenuClick} disabled={isPerformingAction}>
            <MoreVert />
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={anchorEl}
          open={open}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
          PaperProps={{
            sx: {
              ...stylePatterns.card(theme),
            },
          }}
        >
          <MenuItem onClick={() => handleAction(onDuplicate)}>
            <ListItemIcon>
              <FileCopy fontSize="small" />
            </ListItemIcon>
            Duplicate
          </MenuItem>
          <MenuItem onClick={() => handleAction(onArchive)}>
            <ListItemIcon>
              <Archive fontSize="small" />
            </ListItemIcon>
            Archive
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleDeleteClick} sx={{ color: "error.main" }}>
            <ListItemIcon>
              <Delete fontSize="small" color="error" />
            </ListItemIcon>
            Delete
          </MenuItem>
        </Menu>
      </Box>

      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the CV {`"${cvData?.cv_name}"`}?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            disabled={isPerformingAction}
          >
            {isPerformingAction ? <CircularProgress size={20} /> : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
