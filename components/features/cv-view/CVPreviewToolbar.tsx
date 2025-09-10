"use client";

import React, { useState, useCallback } from "react";
import {
  Box,
  Toolbar,
  IconButton,
  Tooltip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Paper,
  useTheme,
  SelectChangeEvent,
  CircularProgress,
  Menu,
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
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  FitScreen as FitScreenIcon,
  NavigateBefore as PrevPageIcon,
  NavigateNext as NextPageIcon,
  Edit as EditIcon,
  ViewColumn as PageBreakIcon,
  CheckCircleOutline,
  Download,
  FavoriteBorder,
  Favorite,
  MoreVert,
  FileCopy,
  Archive,
  Delete,
} from "@mui/icons-material";
import {
  CvStatus,
  CvWithTemplate,
} from "@/components/features/cv-view/types/cv.types";
import { stylePatterns } from "@/styles/themeUtils";
import {
  useCVPreviewStore,
  useCVPreviewStoreInstance,
} from "@/store/cvPreview/CVPreviewProvider";
import * as selectors from "@/store/cvPreview/selectors";
import { ZOOM_LEVELS, ZoomLevel } from "@/store/cvPreview/types";

interface CVPreviewToolbarProps {
  cvData?: CvWithTemplate;
}

export const CVPreviewToolbar: React.FC<CVPreviewToolbarProps> = ({
  cvData,
}) => {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Select state using individual, pre-built selectors for performance and stability
  const zoomLevel = useCVPreviewStore(selectors.selectZoom);
  const currentPage = useCVPreviewStore(selectors.selectCurrentPage);
  const totalPages = useCVPreviewStore(selectors.selectTotalPages);
  const showToolbar = useCVPreviewStore(selectors.selectShowToolbar);
  const showPageBreaks = useCVPreviewStore(selectors.selectShowPageBreaks);
  const enableInlineEdit = useCVPreviewStore(selectors.selectEnableInlineEdit);
  const isFinalizing = useCVPreviewStore(selectors.selectIsFinalizing);
  const isPerformingAction = useCVPreviewStore(
    selectors.selectIsPerformingAction
  );

  const storeInstance = useCVPreviewStoreInstance();
  const {
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    nextPage,
    prevPage,
    togglePageBreaks,
    toggleInlineEdit,
    finalize,
    download,
    toggleFavorite,
    duplicate,
    archive,
    delete: deleteCv,
  } = storeInstance.getState();

  const canZoomIn = React.useMemo(() => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    return currentIndex < ZOOM_LEVELS.length - 1;
  }, [zoomLevel]);

  const canZoomOut = React.useMemo(() => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    return currentIndex > 0;
  }, [zoomLevel]);

  const canPrevPage = currentPage > 1;
  const canNextPage = currentPage < totalPages;
  const open = Boolean(anchorEl);

  const handleZoomChange = useCallback(
    (event: SelectChangeEvent<string>) => {
      setZoom(parseFloat(event.target.value) as ZoomLevel);
    },
    [setZoom]
  );

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = useCallback(async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      console.error("Action failed:", error);
    }
    handleMenuClose();
  }, []);

  const handleDeleteClick = useCallback(() => {
    setDeleteDialogOpen(true);
    handleMenuClose();
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    try {
      await deleteCv();
    } catch (error) {
      console.error("Delete failed:", error);
    }
    setDeleteDialogOpen(false);
  }, [deleteCv]);

  if (!showToolbar) return null;

  return (
    <>
      <Paper
        elevation={1}
        sx={{
          borderRadius: 0,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Toolbar variant="dense" sx={{ minHeight: 48, px: 2 }}>
          {/* Zoom Control */}
          <FormControl size="small" sx={{ minWidth: 80, mr: 2 }}>
            <InputLabel>Zoom</InputLabel>
            <Select
              value={zoomLevel.toString()}
              label="Zoom"
              onChange={handleZoomChange}
            >
              {ZOOM_LEVELS.map((level) => (
                <MenuItem key={level} value={level.toString()}>
                  {Math.round(level * 100)}%
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: "flex", gap: 1, mr: 2 }}>
            <Tooltip title="Zoom Out">
              <IconButton size="small" onClick={zoomOut} disabled={!canZoomOut}>
                <ZoomOutIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Reset Zoom">
              <IconButton size="small" onClick={resetZoom}>
                <FitScreenIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Zoom In">
              <IconButton size="small" onClick={zoomIn} disabled={!canZoomIn}>
                <ZoomInIcon />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Page Navigation */}
          {totalPages > 1 && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mr: 2 }}>
              <IconButton
                size="small"
                onClick={prevPage}
                disabled={!canPrevPage}
              >
                <PrevPageIcon />
              </IconButton>
              <Chip
                size="small"
                label={`${currentPage} / ${totalPages}`}
                variant="outlined"
              />
              <IconButton
                size="small"
                onClick={nextPage}
                disabled={!canNextPage}
              >
                <NextPageIcon />
              </IconButton>
            </Box>
          )}

          <Box sx={{ flexGrow: 1 }} />

          {/* Toggles & Actions */}
          <Tooltip
            title={showPageBreaks ? "Hide Page Breaks" : "Show Page Breaks"}
          >
            <IconButton
              size="small"
              onClick={togglePageBreaks}
              color={showPageBreaks ? "primary" : "default"}
              sx={{ mr: 1 }}
            >
              <PageBreakIcon />
            </IconButton>
          </Tooltip>

          <Tooltip
            title={
              enableInlineEdit ? "Disable Inline Edit" : "Enable Inline Edit"
            }
          >
            <IconButton
              size="small"
              onClick={toggleInlineEdit}
              color={enableInlineEdit ? "primary" : "default"}
              sx={{ mr: 1 }}
            >
              <EditIcon />
            </IconButton>
          </Tooltip>

          {cvData && (
            <>
              {cvData.status !== CvStatus.FINALIZED && (
                <Tooltip title="Finalize & Generate PDF">
                  <IconButton
                    onClick={() => handleAction(finalize)}
                    disabled={isFinalizing || isPerformingAction}
                    size="small"
                    sx={{ mr: 1 }}
                  >
                    {isFinalizing ? (
                      <CircularProgress size={20} />
                    ) : (
                      <CheckCircleOutline />
                    )}
                  </IconButton>
                </Tooltip>
              )}

              {cvData.status === CvStatus.FINALIZED && (
                <Tooltip title="Download PDF">
                  <IconButton
                    onClick={() => handleAction(download)}
                    size="small"
                    sx={{ mr: 1 }}
                  >
                    <Download />
                  </IconButton>
                </Tooltip>
              )}

              <Tooltip
                title={
                  cvData.is_favorite
                    ? "Remove from Favorites"
                    : "Add to Favorites"
                }
              >
                <IconButton
                  onClick={() => handleAction(toggleFavorite)}
                  disabled={isPerformingAction}
                  size="small"
                  sx={{ mr: 1 }}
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
                  size="small"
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
                PaperProps={{
                  sx: { ...stylePatterns.card(theme) },
                }}
              >
                <MenuItem onClick={() => handleAction(duplicate)}>
                  <ListItemIcon>
                    <FileCopy fontSize="small" />
                  </ListItemIcon>
                  Duplicate
                </MenuItem>
                <MenuItem onClick={() => handleAction(archive)}>
                  <ListItemIcon>
                    <Archive fontSize="small" />
                  </ListItemIcon>
                  Archive
                </MenuItem>
                <Divider />
                <MenuItem
                  onClick={handleDeleteClick}
                  sx={{ color: "error.main" }}
                >
                  <ListItemIcon>
                    <Delete fontSize="small" color="error" />
                  </ListItemIcon>
                  Delete
                </MenuItem>
              </Menu>
            </>
          )}
        </Toolbar>
      </Paper>

      {cvData && (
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
      )}
    </>
  );
};

export default CVPreviewToolbar;
