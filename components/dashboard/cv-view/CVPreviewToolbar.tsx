"use client";

import React, { useState, useCallback, useEffect } from "react";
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
} from "@mui/material";
import ConfirmationDialog from "@/components/common/ConfirmationDialog";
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
  Undo as UndoIcon,
  Redo as RedoIcon,
  RestartAlt as ResetIcon,
} from "@mui/icons-material";
import {
  CvStatus,
  CvWithTemplate,
} from "@/components/dashboard/cv-view/types/cv.types";
import { applicationsStayNote } from "@/components/dashboard/cv-management/cvCardShared";
import { stylePatterns } from "@/styles/themeUtils";
import {
  useCVPreviewStore,
  useCVPreviewStoreInstance,
} from "@/store/cvPreview/CVPreviewProvider";
import * as selectors from "@/store/cvPreview/selectors";
import { ZOOM_LEVELS, ZoomLevel } from "@/store/cvPreview/types";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import {
  selectCanUndo,
  selectCanRedo,
  selectCanReset,
  selectInlineEditState,
} from "@/store/documentEditingStore/selectors";

interface CVPreviewToolbarProps {
  cvData?: CvWithTemplate;
  onEditModeCancel?: (elementId: string) => void;
}

export const CVPreviewToolbar: React.FC<CVPreviewToolbarProps> = ({
  cvData,
  onEditModeCancel,
}) => {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  // Get CV ID from cvData
  const cvId = cvData?.id;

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

  // Document editing store selectors and actions
  const canUndo = useDocumentEditingStore(
    cvId ? selectCanUndo(cvId) : () => false
  );
  const canRedo = useDocumentEditingStore(
    cvId ? selectCanRedo(cvId) : () => false
  );
  const canReset = useDocumentEditingStore(
    cvId ? selectCanReset(cvId) : () => false
  );

  const { undo, redo, reset, cancelEdit } = useDocumentEditingStore();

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

  // Get inline edit state for the current document
  const inlineEditState = useDocumentEditingStore(
    cvId ? selectInlineEditState(cvId) : () => null
  );

  // History action handlers
  const handleUndo = useCallback(() => {
    if (cvId && canUndo) {
      // Get current editing element and cancel edit mode in iframe
      if (
        inlineEditState?.isEditingMode &&
        inlineEditState.currentEditElement &&
        onEditModeCancel
      ) {
        onEditModeCancel(inlineEditState.currentEditElement);
      }

      // Cancel any active editing before undo
      cancelEdit(cvId);
      undo(cvId);
    }
  }, [cvId, canUndo, undo, cancelEdit, inlineEditState, onEditModeCancel]);

  const handleRedo = useCallback(() => {
    if (cvId && canRedo) {
      // Get current editing element and cancel edit mode in iframe
      if (
        inlineEditState?.isEditingMode &&
        inlineEditState.currentEditElement &&
        onEditModeCancel
      ) {
        onEditModeCancel(inlineEditState.currentEditElement);
      }

      // Cancel any active editing before redo
      cancelEdit(cvId);
      redo(cvId);
    }
  }, [cvId, canRedo, redo, cancelEdit, inlineEditState, onEditModeCancel]);

  const handleResetClick = useCallback(() => {
    setResetDialogOpen(true);
  }, []);

  const handleResetConfirm = useCallback(() => {
    if (cvId && canReset) {
      // Get current editing element and cancel edit mode in iframe
      if (
        inlineEditState?.isEditingMode &&
        inlineEditState.currentEditElement &&
        onEditModeCancel
      ) {
        onEditModeCancel(inlineEditState.currentEditElement);
      }

      // Cancel any active editing before reset
      cancelEdit(cvId);
      reset(cvId);
    }
    setResetDialogOpen(false);
  }, [cvId, canReset, reset, cancelEdit, inlineEditState, onEditModeCancel]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle shortcuts when not in an input field
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target as HTMLElement)?.contentEditable === "true"
      ) {
        return;
      }

      if (event.ctrlKey || event.metaKey) {
        switch (event.key) {
          case "z":
            if (event.shiftKey) {
              // Ctrl+Shift+Z or Cmd+Shift+Z for redo
              event.preventDefault();
              handleRedo();
            } else {
              // Ctrl+Z or Cmd+Z for undo
              event.preventDefault();
              handleUndo();
            }
            break;
          case "y":
            // Ctrl+Y or Cmd+Y for redo (Windows style)
            event.preventDefault();
            handleRedo();
            break;
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleUndo, handleRedo]);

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

          {/* History Actions */}
          {cvId && (
            <Box sx={{ display: "flex", gap: 0.5, mr: 2 }}>
              <Tooltip title="Undo (Ctrl+Z)">
                <IconButton
                  size="small"
                  onClick={handleUndo}
                  disabled={!canUndo}
                >
                  <UndoIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Redo (Ctrl+Y)">
                <IconButton
                  size="small"
                  onClick={handleRedo}
                  disabled={!canRedo}
                >
                  <RedoIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Reset All Changes">
                <IconButton
                  size="small"
                  onClick={handleResetClick}
                  disabled={!canReset}
                >
                  <ResetIcon />
                </IconButton>
              </Tooltip>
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
              onClick={() => {
                toggleInlineEdit();
              }}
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
        <>
          <ConfirmationDialog
            open={deleteDialogOpen}
            onClose={() => setDeleteDialogOpen(false)}
            onConfirm={handleDeleteConfirm}
            title="Confirm Deletion"
            description={[
              `Are you sure you want to delete the CV "${cvData?.cv_name}"?`,
              applicationsStayNote(cvData.application_count ?? 0),
            ]
              .filter(Boolean)
              .join(" ")}
          />

          <ConfirmationDialog
            open={resetDialogOpen}
            onClose={() => setResetDialogOpen(false)}
            onConfirm={handleResetConfirm}
            title="Reset All Changes"
            description={`Are you sure you want to reset all changes to the CV "${cvData?.cv_name}"? This will revert the document to its original state and cannot be undone.`}
          />
        </>
      )}
    </>
  );
};

export default CVPreviewToolbar;
