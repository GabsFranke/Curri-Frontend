"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  Menu,
  MenuItem,
  useTheme,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
} from "@mui/material";
import {
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  Send as SendIcon,
  Download as DownloadIcon,
  MoreVert as MoreVertIcon,
  Description as DescriptionIcon,
  Chat as ChatIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { useCvActions } from "@/hooks/useCvActions";
import { patchCvMetadata } from "@/lib/apiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";

interface CVCardProps {
  cv: CvMetadata;
  isSelected: boolean;
  isOpen?: boolean; // Whether this CV has an open tab
  onSelect: (cvId: string | null) => void;
  onFavoriteToggle: (cvId: string, currentValue: boolean) => void;
  onCvUpdated?: () => void;
}

/**
 * Get status color for badge
 */
const getStatusColor = (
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
const formatDate = (date: Date | string): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/**
 * CVCard Component
 *
 * Displays a single CV card with thumbnail, metadata, and quick actions
 */
const CVCard: React.FC<CVCardProps> = ({
  cv,
  isSelected,
  isOpen = false,
  onSelect,
  onFavoriteToggle,
  onCvUpdated,
}) => {
  const theme = useTheme();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { duplicateCv, archiveCv, deleteCv, downloadCv } = useCvActions();
  const addCvToContext = useChatContextStore((state) => state.addCvToContext);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [metadataDialogOpen, setMetadataDialogOpen] = useState(false);
  const [editedMetadata, setEditedMetadata] = useState({
    cv_name: cv.cv_name || "",
    version: cv.version || "",
    notes: cv.notes || "",
    tags: cv.tags?.join(", ") || "",
  });

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleFavoriteClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onFavoriteToggle(cv.id, cv.is_favorite ?? false);
  };

  const handleOpenApplications = (event: React.MouseEvent) => {
    event.stopPropagation();
    // Select this CV and navigate to Applications tab
    onSelect(cv.id);
    router.push("/dashboard/my-cvs");
  };

  const handleAddToChat = (event: React.MouseEvent) => {
    event.stopPropagation();
    addCvToContext(cv);
    setChatDrawerOpen(true);
    showSnackbar(`Added "${cv.cv_name || 'CV'}" to chat context`, "success");
  };

  const handleDownload = async (event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await downloadCv(cv.id);
    } catch (error) {
      console.error("Failed to download CV:", error);
    }
  };

  const handleEditMetadata = () => {
    setEditedMetadata({
      cv_name: cv.cv_name || "",
      version: cv.version || "",
      notes: cv.notes || "",
      tags: cv.tags?.join(", ") || "",
    });
    setMetadataDialogOpen(true);
    handleMenuClose();
  };

  const handleSaveMetadata = async () => {
    try {
      const tagsArray = editedMetadata.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      await patchCvMetadata(cv.id, {
        cv_name: editedMetadata.cv_name,
        version: editedMetadata.version || undefined,
        notes: editedMetadata.notes || undefined,
        tags: tagsArray,
      });

      showSnackbar("CV metadata updated successfully", "success");
      setMetadataDialogOpen(false);
      onCvUpdated?.();
    } catch (error) {
      console.error("Failed to update metadata:", error);
      showSnackbar("Failed to update CV metadata", "error");
    }
  };

  const handleDuplicate = async () => {
    handleMenuClose();
    try {
      await duplicateCv(cv.id);
      onCvUpdated?.();
    } catch (error) {
      console.error("Failed to duplicate CV:", error);
    }
  };

  const handleArchive = async () => {
    handleMenuClose();
    try {
      await archiveCv(cv.id);
      onCvUpdated?.();
    } catch (error) {
      console.error("Failed to archive CV:", error);
    }
  };

  const handleDeleteClick = () => {
    setDeleteDialogOpen(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    try {
      await deleteCv(cv.id);
      setDeleteDialogOpen(false);
      onCvUpdated?.();
    } catch (error) {
      console.error("Failed to delete CV:", error);
    }
  };

  const handleCardClick = () => {
    if (isSelected) {
      // If already selected, deselect it
      onSelect(null);
    } else {
      // Select this CV in the store and open the CV detail page
      onSelect(cv.id);
      router.push(`/dashboard/my-cvs/${cv.id}`);
    }
  };

  return (
    <Card
      onClick={handleCardClick}
      sx={{
        mb: 1.5,
        cursor: "pointer",
        border: `2px solid ${
          isSelected ? theme.palette.primary.main : "transparent"
        }`,
        backgroundColor: isSelected
          ? theme.palette.action.selected
          : theme.palette.background.paper,
        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        transform: isSelected ? "scale(1.02)" : "scale(1)",
        "&:hover": {
          boxShadow: theme.shadows[4],
          transform: isSelected ? "scale(1.02)" : "translateY(-2px)",
          borderColor: isSelected
            ? theme.palette.primary.main
            : theme.palette.primary.light,
        },
      }}
    >
      <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
        <Box sx={{ display: "flex", gap: 1.5 }}>
          {/* Thumbnail or Icon */}
          <Box
            sx={{
              width: 60,
              height: 80,
              borderRadius: 1,
              backgroundColor: theme.palette.action.hover,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              position: "relative",
            }}
          >
            {cv.thumbnail_storage_location_key ? (
              <Box
                component="img"
                src={cv.thumbnail_storage_location_key}
                alt={cv.cv_name || "CV"}
                sx={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  borderRadius: 1,
                }}
              />
            ) : (
              <DescriptionIcon sx={{ fontSize: 32, color: "text.secondary" }} />
            )}
            {/* Open indicator badge */}
            {isOpen && (
              <Box
                sx={{
                  position: "absolute",
                  top: 4,
                  right: 4,
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  backgroundColor: theme.palette.success.main,
                  border: `2px solid ${theme.palette.background.paper}`,
                  boxShadow: theme.shadows[2],
                }}
              />
            )}
          </Box>

          {/* CV Info */}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {/* Header Row */}
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                mb: 0.5,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="subtitle2"
                  sx={{
                    fontWeight: 600,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {cv.cv_name || "Untitled CV"}
                </Typography>
              </Box>

              {/* Favorite Icon */}
              <IconButton
                size="small"
                onClick={handleFavoriteClick}
                sx={{ ml: 0.5, p: 0.5 }}
              >
                {cv.is_favorite ? (
                  <FavoriteIcon sx={{ fontSize: 18, color: "error.main" }} />
                ) : (
                  <FavoriteBorderIcon sx={{ fontSize: 18 }} />
                )}
              </IconButton>
            </Box>

            {/* Version Badge and Application Count */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
              {cv.version && (
                <Chip
                  label={`v${cv.version}`}
                  size="small"
                  sx={{ height: 20, fontSize: "0.7rem" }}
                />
              )}
              {cv.application_count !== undefined &&
                cv.application_count > 0 && (
                  <Chip
                    label={`${cv.application_count} app${
                      cv.application_count !== 1 ? "s" : ""
                    }`}
                    size="small"
                    color="primary"
                    variant="outlined"
                    sx={{ height: 20, fontSize: "0.7rem" }}
                  />
                )}
            </Box>

            {/* Tags */}
            {cv.tags && cv.tags.length > 0 && (
              <Box sx={{ display: "flex", gap: 0.5, mb: 1, flexWrap: "wrap" }}>
                {cv.tags.slice(0, 3).map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    sx={{ height: 18, fontSize: "0.65rem" }}
                  />
                ))}
                {cv.tags.length > 3 && (
                  <Chip
                    label={`+${cv.tags.length - 3}`}
                    size="small"
                    sx={{ height: 18, fontSize: "0.65rem" }}
                  />
                )}
              </Box>
            )}

            {/* Footer Row */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                {/* Status Badge */}
                {cv.status && (
                  <Chip
                    label={cv.status}
                    size="small"
                    color={getStatusColor(cv.status)}
                    sx={{ height: 18, fontSize: "0.65rem" }}
                  />
                )}
                {/* Last Updated */}
                <Typography variant="caption" color="text.secondary">
                  {formatDate(cv.updated_at)}
                </Typography>
              </Box>

              {/* Quick Actions */}
              <Box sx={{ display: "flex", gap: 0.5 }}>
                <Tooltip title="Add to Chat">
                  <IconButton
                    size="small"
                    sx={{ p: 0.5 }}
                    onClick={handleAddToChat}
                  >
                    <ChatIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Applications">
                  <IconButton
                    size="small"
                    sx={{ p: 0.5 }}
                    onClick={handleOpenApplications}
                  >
                    <SendIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
                {cv.status === CvStatus.FINALIZED && (
                  <Tooltip title="Download">
                    <IconButton
                      size="small"
                      sx={{ p: 0.5 }}
                      onClick={handleDownload}
                    >
                      <DownloadIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>
                )}
                <Tooltip title="More">
                  <IconButton
                    size="small"
                    onClick={handleMenuClick}
                    sx={{ p: 0.5 }}
                  >
                    <MoreVertIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
          </Box>
        </Box>
      </CardContent>

      {/* More Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        onClick={(e) => e.stopPropagation()}
      >
        <MenuItem onClick={handleEditMetadata}>Edit Metadata</MenuItem>
        <MenuItem onClick={handleDuplicate}>Duplicate</MenuItem>
        <MenuItem onClick={handleArchive}>Archive</MenuItem>
        <MenuItem onClick={handleDeleteClick} sx={{ color: "error.main" }}>
          Delete
        </MenuItem>
      </Menu>

      {/* Edit Metadata Dialog */}
      <Dialog
        open={metadataDialogOpen}
        onClose={() => setMetadataDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        onClick={(e) => e.stopPropagation()}
      >
        <DialogTitle>Edit CV Metadata</DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
            <TextField
              label="CV Name"
              value={editedMetadata.cv_name}
              onChange={(e) =>
                setEditedMetadata({
                  ...editedMetadata,
                  cv_name: e.target.value,
                })
              }
              fullWidth
              required
            />
            <TextField
              label="Version"
              value={editedMetadata.version}
              onChange={(e) =>
                setEditedMetadata({
                  ...editedMetadata,
                  version: e.target.value,
                })
              }
              fullWidth
              placeholder="e.g., 1.0, Final, Draft"
            />
            <TextField
              label="Tags"
              value={editedMetadata.tags}
              onChange={(e) =>
                setEditedMetadata({ ...editedMetadata, tags: e.target.value })
              }
              fullWidth
              placeholder="Comma-separated tags (e.g., backend, senior, fintech)"
              helperText="Separate tags with commas"
            />
            <TextField
              label="Notes"
              value={editedMetadata.notes}
              onChange={(e) =>
                setEditedMetadata({ ...editedMetadata, notes: e.target.value })
              }
              fullWidth
              multiline
              rows={3}
              placeholder="Private notes about this CV version"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMetadataDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSaveMetadata}
            variant="contained"
            disabled={!editedMetadata.cv_name.trim()}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onClick={(e) => e.stopPropagation()}
      >
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete the CV &quot;{cv.cv_name}&quot;?
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
};

export default CVCard;
