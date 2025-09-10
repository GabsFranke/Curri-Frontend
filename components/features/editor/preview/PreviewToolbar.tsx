"use client";

import React, { useState, useCallback, useMemo } from "react";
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
import type { ZoomLevel } from "@/store/cvPreview/types";

interface PreviewToolbarProps {
  cvData?: CvWithTemplate;
  zoomLevel: ZoomLevel;
  currentPage: number;
  totalPages: number;
  showToolbar: boolean;
  showPageBreaks: boolean;
  enableInlineEdit: boolean;
  isFinalizing: boolean;
  isPerformingAction: boolean;
  setZoom: (zoom: ZoomLevel) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  nextPage: () => void;
  prevPage: () => void;
  togglePageBreaks: () => void;
  toggleInlineEdit: () => void;
  finalize: () => Promise<void>;
  download: () => Promise<void>;
  toggleFavorite: () => Promise<void>;
  duplicate: () => Promise<void>;
  archive: () => Promise<void>;
  delete: () => Promise<void>;
}

const ZOOM_LEVELS: ZoomLevel[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const PreviewToolbar: React.FC<PreviewToolbarProps> = ({
  cvData,
  zoomLevel,
  currentPage,
  totalPages,
  showToolbar,
  showPageBreaks,
  enableInlineEdit,
  isFinalizing,
  isPerformingAction,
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
}) => {
  // Derived values - memoized to avoid recalculation
  const canZoomIn = useMemo(() => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    return currentIndex < ZOOM_LEVELS.length - 1;
  }, [zoomLevel]);

  const canZoomOut = useMemo(() => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    return currentIndex > 0;
  }, [zoomLevel]);

  const canPrevPage = currentPage > 1;
  const canNextPage = currentPage < totalPages;
  const show = showToolbar;
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const open = Boolean(anchorEl);

  const handleZoomChange = useCallback(
    (event: SelectChangeEvent<string>) => {
      setZoom(parseFloat(event.target.value) as ZoomLevel);
    },
    [setZoom]
  );

  const handleZoomOut = useCallback(() => {
    zoomOut();
  }, [zoomOut]);

  const handleZoomIn = useCallback(() => {
    zoomIn();
  }, [zoomIn]);

  const handleFitScreen = useCallback(() => {
    resetZoom();
  }, [resetZoom]);

  const handlePrevPage = useCallback(() => {
    prevPage();
  }, [prevPage]);

  const handleNextPage = useCallback(() => {
    nextPage();
  }, [nextPage]);

  // Action handlers from CVPreviewActionBar
  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = useCallback(
    async (action: () => Promise<void>) => {
      try {
        await action();
      } catch (error) {
        // Error is handled by the store action wrapper
        console.error("Action failed:", error);
      }
      handleMenuClose();
    },
    [] // No dependencies, safe to define at top level
  );

  const handleDeleteClick = useCallback(() => {
    setDeleteDialogOpen(true);
    handleMenuClose();
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    try {
      await deleteCv();
    } catch (error) {
      // Error is handled by the store action wrapper
      console.error("Delete failed:", error);
    }
    setDeleteDialogOpen(false);
  }, [deleteCv]);

  if (!show) return null;

  return (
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
            <IconButton
              size="small"
              onClick={handleZoomOut}
              disabled={!canZoomOut}
            >
              <ZoomOutIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Reset Zoom">
            <IconButton size="small" onClick={handleFitScreen}>
              <FitScreenIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Zoom In">
            <IconButton
              size="small"
              onClick={handleZoomIn}
              disabled={!canZoomIn}
            >
              <ZoomInIcon />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Page Navigation */}
        {totalPages > 1 && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mr: 2 }}>
            <IconButton
              size="small"
              onClick={handlePrevPage}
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
              onClick={handleNextPage}
              disabled={!canNextPage}
            >
              <NextPageIcon />
            </IconButton>
          </Box>
        )}

        <Box sx={{ flexGrow: 1 }} />

        {/* Page Break Toggle */}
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

        {/* Inline Edit Toggle */}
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

        {/* CV Actions */}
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

            <>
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
                  sx: {
                    ...stylePatterns.card(theme),
                  },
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
          </>
        )}
      </Toolbar>

      {/* Delete Confirmation Dialog */}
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
    </Paper>
  );
};

export default PreviewToolbar;
