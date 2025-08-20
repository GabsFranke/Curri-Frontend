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
  const {
    finalizeCvPdf,
    duplicateCv,
    archiveCv,
    deleteCv,
    getCvDownloadUrl,
    updateCvMetadata,
  } = useApiClient();
  const { showSnackbar } = useSnackbar();
  // Note: We use direct SWR mutate instead of the hook's mutate for better control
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
    
    setIsPerformingAction(true);
    const swrKey = `/api/v1/cvs/${cvData.id}/view`;
    
    try {
      switch (action) {
        case "favorite":
          // Optimistic update using SWR mutate
          const optimisticFavoriteData: CvWithTemplate = {
            ...cvData,
            is_favorite: !cvData.is_favorite,
          };
          
          // Update cache optimistically
          await mutate(swrKey, optimisticFavoriteData, false);
          
          try {
            // Perform the actual API mutation
            await updateCvMetadata(cvData.id, {
              is_favorite: !cvData.is_favorite,
            });
            
            // Revalidate to ensure consistency
            await mutate(swrKey);
            
            showSnackbar(
              `CV ${
                cvData.is_favorite ? "removed from" : "added to"
              } favorites.`,
              "success"
            );
          } catch (error) {
            // Revert optimistic update on error
            await mutate(swrKey);
            throw error;
          }
          break;
          
        case "download":
          const result = await getCvDownloadUrl(cvData.id);
          window.open(result.data.downloadUrl, "_blank");
          showSnackbar("CV download started.", "success");
          break;
          
        case "duplicate":
          await duplicateCv(cvData.id);
          showSnackbar("CV duplicated successfully.", "success");
          // Revalidate current CV and invalidate CV list cache
          await mutate(swrKey);
          await mutate((key) => 
            typeof key === 'string' && key.startsWith('/api/v1/cvs') && !key.includes('/view')
          );
          break;
          
        case "archive":
          // Optimistic update for archive status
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
            // Revert optimistic update on error
            await mutate(swrKey);
            throw error;
          }
          break;
          
        case "delete":
          // This should probably open a confirmation dialog in a real app
          await deleteCv(cvData.id);
          showSnackbar("CV deleted successfully.", "success");
          // Invalidate the specific CV cache and CV list cache
          await mutate(swrKey, undefined, false);
          await mutate((key) => 
            typeof key === 'string' && key.startsWith('/api/v1/cvs') && !key.includes('/view')
          );
          break;
      }
    } catch {
      showSnackbar(`Failed to ${action} CV.`, "error");
    } finally {
      setIsPerformingAction(false);
    }

    handleMenuClose();
  };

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
      {cvData.status !== CvStatus.FINALIZED && (
        <Tooltip title="Finalize & Generate PDF">
          <IconButton
            onClick={async () => {
              if (isFinalizing) return;
              
              setFinalizing(true);
              const swrKey = `/api/v1/cvs/${cvData.id}/view`;
              
              try {
                // Optimistic update to immediately show finalized status
                const optimisticData: CvWithTemplate = {
                  ...cvData,
                  status: CvStatus.FINALIZED,
                };
                
                await mutate(swrKey, optimisticData, false);
                
                try {
                  // Perform the actual API mutation
                  await finalizeCvPdf(cvData.id);
                  
                  // Revalidate to get the actual server state
                  await mutate(swrKey);
                  
                  showSnackbar("PDF finalized successfully!", "success");
                } catch (error) {
                  // Revert optimistic update on error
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
  );
};
