"use client";

import React, { useState } from "react";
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

export type ZoomLevel = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

interface PreviewToolbarProps {
  /** Current zoom level */
  zoomLevel: ZoomLevel;
  /** Current page number */
  currentPage: number;
  /** Total number of pages */
  totalPages: number;
  /** Whether inline editing is enabled */
  enableInlineEdit: boolean;
  /** Whether to show the toolbar */
  show: boolean;
  /** Whether to show page break indicators */
  showPageBreaks: boolean;
  /** Callback when zoom level changes */
  onZoomChange: (level: ZoomLevel) => void;
  /** Callback when page changes */
  onPageChange: (page: number) => void;
  /** Callback when page break visibility toggles */
  onPageBreakToggle: (show: boolean) => void;
  /** Callback when inline edit mode toggles */
  onInlineEditToggle: (enabled: boolean) => void;
  /** CV Data for actions */
  cvData?: CvWithTemplate;
  /** Callback for finalizing CV */
  onFinalize?: () => Promise<void>;
  /** Callback for downloading CV */
  onDownload?: () => Promise<void>;
  /** Callback for toggling favorite status */
  onToggleFavorite?: () => Promise<void>;
  /** Callback for duplicating CV */
  onDuplicate?: () => Promise<void>;
  /** Callback for archiving CV */
  onArchive?: () => Promise<void>;
  /** Callback for deleting CV */
  onDelete?: () => Promise<void>;
  /** Loading state for finalizing action */
  isFinalizing?: boolean;
  /** General loading state for actions */
  isPerformingAction?: boolean;
}

const ZOOM_LEVELS: ZoomLevel[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const PreviewToolbar: React.FC<PreviewToolbarProps> = ({
  zoomLevel,
  currentPage,
  totalPages,
  enableInlineEdit,
  show,
  showPageBreaks,
  onZoomChange,
  onPageChange,
  onPageBreakToggle,
  onInlineEditToggle,
  cvData,
  onFinalize,
  onDownload,
  onToggleFavorite,
  onDuplicate,
  onArchive,
  onDelete,
  isFinalizing = false,
  isPerformingAction = false,
}) => {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const open = Boolean(anchorEl);

  if (!show) return null;

  const handleZoomChange = (event: SelectChangeEvent<string>) => {
    onZoomChange(parseFloat(event.target.value) as ZoomLevel);
  };

  const handleZoomOut = () => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    if (currentIndex > 0) {
      onZoomChange(ZOOM_LEVELS[currentIndex - 1]);
    }
  };

  const handleZoomIn = () => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    if (currentIndex < ZOOM_LEVELS.length - 1) {
      onZoomChange(ZOOM_LEVELS[currentIndex + 1]);
    }
  };

  const handleFitScreen = () => {
    onZoomChange(1);
  };

  const handlePrevPage = () => {
    onPageChange(Math.max(1, currentPage - 1));
  };

  const handleNextPage = () => {
    onPageChange(Math.min(totalPages, currentPage + 1));
  };

  // Action handlers from CVPreviewActionBar
  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = async (action: () => Promise<void> | undefined) => {
    if (action) {
      await action();
    }
    handleMenuClose();
  };

  const handleDeleteClick = () => {
    setDeleteDialogOpen(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    if (onDelete) {
      await onDelete();
    }
    setDeleteDialogOpen(false);
  };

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
              disabled={zoomLevel <= ZOOM_LEVELS[0]}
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
              disabled={zoomLevel >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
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
              disabled={currentPage <= 1}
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
              disabled={currentPage >= totalPages}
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
            onClick={() => onPageBreakToggle(!showPageBreaks)}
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
            onClick={() => onInlineEditToggle(!enableInlineEdit)}
            color={enableInlineEdit ? "primary" : "default"}
            sx={{ mr: 1 }}
          >
            <EditIcon />
          </IconButton>
        </Tooltip>

        {/* CV Actions */}
        {cvData && (
          <>
            {cvData.status !== CvStatus.FINALIZED && onFinalize && (
              <Tooltip title="Finalize & Generate PDF">
                <IconButton
                  onClick={onFinalize}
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

            {cvData.status === CvStatus.FINALIZED && onDownload && (
              <Tooltip title="Download PDF">
                <IconButton
                  onClick={() => handleAction(onDownload)}
                  size="small"
                  sx={{ mr: 1 }}
                >
                  <Download />
                </IconButton>
              </Tooltip>
            )}

            {onToggleFavorite && (
              <Tooltip
                title={
                  cvData.is_favorite
                    ? "Remove from Favorites"
                    : "Add to Favorites"
                }
              >
                <IconButton
                  onClick={() => handleAction(onToggleFavorite)}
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
            )}

            {(onDuplicate || onArchive || onDelete) && (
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
                  {onDuplicate && (
                    <MenuItem onClick={() => handleAction(onDuplicate)}>
                      <ListItemIcon>
                        <FileCopy fontSize="small" />
                      </ListItemIcon>
                      Duplicate
                    </MenuItem>
                  )}
                  {onArchive && (
                    <MenuItem onClick={() => handleAction(onArchive)}>
                      <ListItemIcon>
                        <Archive fontSize="small" />
                      </ListItemIcon>
                      Archive
                    </MenuItem>
                  )}
                  {onDelete && onDuplicate && <Divider />}
                  {onDelete && (
                    <MenuItem
                      onClick={handleDeleteClick}
                      sx={{ color: "error.main" }}
                    >
                      <ListItemIcon>
                        <Delete fontSize="small" color="error" />
                      </ListItemIcon>
                      Delete
                    </MenuItem>
                  )}
                </Menu>
              </>
            )}
          </>
        )}
      </Toolbar>

      {/* Delete Confirmation Dialog */}
      {cvData && onDelete && (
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
