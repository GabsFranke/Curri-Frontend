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
} from "@mui/material";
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
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { mutate } from "swr";

interface CVPreviewActionBarProps {
  cvData: CvWithTemplate;
}

export const CVPreviewActionBar: React.FC<CVPreviewActionBarProps> = ({ 
  cvData 
}) => {
  const [isFinalizing, setFinalizing] = useState(false);
  const [isPerformingAction, setIsPerformingAction] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const {
    finalizeCvPdf,
    duplicateCv,
    archiveCv,
    deleteCv,
    getCvDownloadUrl,
    updateCvMetadata,
  } = useApiClient();
  const { showSnackbar } = useSnackbar();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = async (action: string) => {
    if (isPerformingAction) return;

    const swrKey = `/api/v1/cvs/${cvData.id}/view`;

    try {
      switch (action) {
        case "favorite":
          setIsPerformingAction(true);
          const optimisticFavoriteData: CvWithTemplate = {
            ...cvData,
            is_favorite: !cvData.is_favorite,
          };
          await mutate(swrKey, optimisticFavoriteData, false);
          try {
            await updateCvMetadata(cvData.id, {
              is_favorite: !cvData.is_favorite,
            });
            await mutate(swrKey);
            showSnackbar(
              `CV ${
                cvData.is_favorite ? "removed from" : "added to"
              } favorites.`,
              "success"
            );
          } catch (error) {
            await mutate(swrKey);
            throw error;
          }
          break;

        case "download":
          setIsPerformingAction(true);
          const result = await getCvDownloadUrl(cvData.id);
          window.open(result.data.downloadUrl, "_blank");
          showSnackbar("CV download started.", "success");
          break;

        case "duplicate":
          setIsPerformingAction(true);
          await duplicateCv(cvData.id);
          showSnackbar("CV duplicated successfully.", "success");
          await mutate(swrKey);
          await mutate((key) => 
            typeof key === 'string' && key.startsWith('/api/v1/cvs') && !key.includes('/view')
          );
          break;

        case "archive":
          setIsPerformingAction(true);
          const optimisticArchivedData: CvWithTemplate = {
            ...cvData,
            status: CvStatus.ARCHIVED,
          };
          await mutate(swrKey, optimisticArchivedData, false);
          try {
            await archiveCv(cvData.id);
            await mutate(swrKey);
            showSnackbar("CV archived successfully.", "success");
          } catch (error) {
            await mutate(swrKey);
            throw error;
          }
          break;

        case "delete":
          setDeleteDialogOpen(true);
          break;
      }
    } catch {
      showSnackbar(`Failed to ${action} CV.`, "error");
    } finally {
      if (action !== 'delete') {
        setIsPerformingAction(false);
      }
    }

    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    if (isPerformingAction) return;

    setIsPerformingAction(true);
    const swrKey = `/api/v1/cvs/${cvData.id}/view`;

    try {
      await deleteCv(cvData.id);
      showSnackbar("CV deleted successfully.", "success");
      await mutate(swrKey, undefined, false);
      await mutate((key) => 
        typeof key === 'string' && key.startsWith('/api/v1/cvs') && !key.includes('/view')
      );
      setDeleteDialogOpen(false);
    } catch (error) {
      showSnackbar(`Failed to delete CV. Error: ${error}`, "error");
    } finally {
      setIsPerformingAction(false);
    }
  };

  return (
    <>
      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          p: 1,
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        {cvData.status !== CvStatus.FINALIZED && (
          <Tooltip title="Finalize & Generate PDF">
            <IconButton
              onClick={async () => {
                if (isFinalizing) return;
                
                setFinalizing(true);
                const swrKey = `/api/v1/cvs/${cvData.id}/view`;
                
                try {
                  const optimisticData: CvWithTemplate = {
                    ...cvData,
                    status: CvStatus.FINALIZED,
                  };
                  await mutate(swrKey, optimisticData, false);
                  try {
                    await finalizeCvPdf(cvData.id);
                    await mutate(swrKey);
                    showSnackbar("PDF finalized successfully!", "success");
                  } catch (error) {
                    await mutate(swrKey);
                    throw error;
                  }
                } catch {
                  showSnackbar("Failed to finalize PDF.", "error");
                } finally {
                  setFinalizing(false);
                }
              }}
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
            <IconButton onClick={() => handleAction("download")}>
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
            onClick={() => handleAction("favorite")}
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
          <IconButton 
            onClick={handleMenuClick}
            disabled={isPerformingAction}
          >
            <MoreVert />
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={anchorEl}
          open={open}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          <MenuItem onClick={() => handleAction("duplicate")}>
            <ListItemIcon>
              <FileCopy fontSize="small" />
            </ListItemIcon>
            Duplicate
          </MenuItem>
          <MenuItem onClick={() => handleAction("archive")}>
            <ListItemIcon>
              <Archive fontSize="small" />
            </ListItemIcon>
            Archive
          </MenuItem>
          <Divider />
          <MenuItem
            onClick={() => handleAction("delete")}
            sx={{ color: "error.main" }}
          >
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
            {isPerformingAction ? (
              <CircularProgress size={20} />
            ) : (
              "Delete"
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};