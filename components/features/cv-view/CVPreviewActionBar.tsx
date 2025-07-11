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
import { useCvStore } from "@/store/cv-editor-store";
import { CvStatus } from "./types/cv.types";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";

export const CVPreviewActionBar: React.FC = () => {
  const { cvMetadata, isFinalizing, setFinalizing, setCvData, template } =
    useCvStore();
  const {
    finalizeCvPdf,
    updateCvMetadata,
    duplicateCv,
    archiveCv,
    deleteCv,
    getCvDownloadUrl,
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
    if (!cvMetadata) return;

    try {
      switch (action) {
        case "favorite":
          await updateCvMetadata(cvMetadata.id, {
            is_favorite: !cvMetadata.is_favorite,
          });
          showSnackbar(
            `CV ${
              cvMetadata.is_favorite ? "removed from" : "added to"
            } favorites.`,
            "success"
          );
          break;
        case "download":
          const result = await getCvDownloadUrl(cvMetadata.id);
          window.open(result.data.downloadUrl, "_blank");
          showSnackbar("CV download started.", "success");
          break;
        case "duplicate":
          await duplicateCv(cvMetadata.id);
          showSnackbar("CV duplicated successfully.", "success");
          break;
        case "archive":
          await archiveCv(cvMetadata.id);
          showSnackbar("CV archived successfully.", "success");
          break;
        case "delete":
          // This should probably open a confirmation dialog
          await deleteCv(cvMetadata.id);
          showSnackbar("CV deleted successfully.", "success");
          break;
      }
    } catch {
      showSnackbar(`Failed to ${action} CV.`, "error");
    }

    handleMenuClose();
  };

  if (!cvMetadata) {
    return null;
  }

  return (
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
      {cvMetadata.status !== CvStatus.FINALIZED && (
        <Tooltip title="Finalize & Generate PDF">
          <IconButton
            onClick={async () => {
              if (!cvMetadata) return;
              setFinalizing(true);
              try {
                await finalizeCvPdf(cvMetadata.id);
                if (cvMetadata && template) {
                  setCvData({
                    ...cvMetadata,
                    status: CvStatus.FINALIZED,
                    template: template,
                  });
                }
                showSnackbar("PDF finalized successfully!", "success");
              } catch {
                showSnackbar("Failed to finalize PDF.", "error");
              } finally {
                setFinalizing(false);
              }
            }}
            disabled={isFinalizing}
          >
            {isFinalizing ? (
              <CircularProgress size={24} />
            ) : (
              <CheckCircleOutline />
            )}
          </IconButton>
        </Tooltip>
      )}

      {cvMetadata.status === CvStatus.FINALIZED && (
        <Tooltip title="Download PDF">
          <IconButton onClick={() => handleAction("download")}>
            <Download />
          </IconButton>
        </Tooltip>
      )}

      <Tooltip
        title={
          cvMetadata.is_favorite ? "Remove from Favorites" : "Add to Favorites"
        }
      >
        <IconButton onClick={() => handleAction("favorite")}>
          {cvMetadata.is_favorite ? (
            <Favorite color="error" />
          ) : (
            <FavoriteBorder />
          )}
        </IconButton>
      </Tooltip>

      <Tooltip title="More Actions">
        <IconButton onClick={handleMenuClick}>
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
  );
};
