"use client";

import React, { useState, useEffect } from "react";
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Chip,
  Typography,
  Menu,
  MenuItem,
  IconButton,
  CircularProgress,
  Alert,
  Pagination,
  Divider,
  ListItemIcon,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
} from "@mui/material";
import {
  MoreVert,
  Favorite,
  FavoriteBorder,
  Download,
  Edit,
  FileCopy,
  Archive,
  Delete,
  Description,
} from "@mui/icons-material";
import { useApiClient } from "@/hooks/useApiClient";
import { CvMetadata, PaginatedCvList, CvStatus } from "./types/cv.types";
import { AlertColor } from "@mui/material/Alert";

interface CVListProps {
  onCvSelect: (id: string) => void;
  selectedCvId?: string | null;
  showSnackbar: (message: string, severity?: AlertColor) => void;
}

interface CVItemProps {
  cv: CvMetadata;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onAction: (action: string, cv: CvMetadata) => void;
}

const getStatusColor = (
  status: CvStatus
): "default" | "primary" | "success" | "warning" | "error" => {
  switch (status) {
    case "FINALIZED":
      return "success";
    case "DRAFT":
      return "warning";
    case "PREVIEW_READY":
      return "primary";
    case "ERROR":
      return "error";
    default:
      return "default";
  }
};

const CVItem: React.FC<CVItemProps> = ({
  cv,
  isSelected,
  onSelect,
  onAction,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = (action: string) => {
    onAction(action, cv);
    handleMenuClose();
  };

  const status = cv.status as CvStatus;

  return (
    <>
      <ListItem
        disablePadding
        sx={{
          bgcolor: isSelected ? "action.selected" : "transparent",
          borderRadius: 1,
          mb: 0.5,
          "&:hover": {
            bgcolor: isSelected ? "action.selected" : "action.hover",
          },
        }}
      >
        <ListItemButton
          onClick={() => onSelect(cv.id)}
          sx={{
            borderRadius: 1,
            py: 1.5,
            px: 2,
          }}
        >
          <ListItemIcon sx={{ minWidth: 36 }}>
            <Description color={isSelected ? "primary" : "action"} />
          </ListItemIcon>
          <ListItemText
            primary={cv.cv_name}
            secondary={
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.5 }}
              >
                <Chip
                  label={status}
                  size="small"
                  color={getStatusColor(status)}
                  sx={{ fontSize: "0.7rem", height: 20 }}
                />
                <Typography variant="caption" color="text.secondary">
                  {new Date(cv.updated_at).toLocaleDateString()}
                </Typography>
                {cv.is_favorite && (
                  <Favorite sx={{ fontSize: 14, color: "error.main" }} />
                )}
              </Box>
            }
            primaryTypographyProps={{
              variant: "body2",
              sx: {
                fontWeight: isSelected ? 600 : 500,
                color: isSelected ? "primary.main" : "text.primary",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              },
            }}
            secondaryTypographyProps={{
              component: "div",
              sx: {
                mt: 0,
              },
            }}
          />
          <IconButton
            size="small"
            onClick={handleMenuClick}
            sx={{
              ml: 1,
              opacity: isSelected ? 1 : 0.7,
              "&:hover": { opacity: 1 },
            }}
          >
            <MoreVert fontSize="small" />
          </IconButton>
        </ListItemButton>
      </ListItem>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        PaperProps={{
          sx: {
            minWidth: 180,
            boxShadow: 3,
          },
        }}
      >
        <MenuItem onClick={() => handleAction("favorite")}>
          <ListItemIcon>
            {cv.is_favorite ? (
              <Favorite fontSize="small" color="error" />
            ) : (
              <FavoriteBorder fontSize="small" />
            )}
          </ListItemIcon>
          {cv.is_favorite ? "Remove from Favorites" : "Add to Favorites"}
        </MenuItem>

        {(status === "DRAFT" || status === "PREVIEW_READY") && (
          <MenuItem onClick={() => handleAction("edit")}>
            <ListItemIcon>
              <Edit fontSize="small" />
            </ListItemIcon>
            Edit CV
          </MenuItem>
        )}

        {status === "FINALIZED" && [
          <MenuItem key="download" onClick={() => handleAction("download")}>
            <ListItemIcon>
              <Download fontSize="small" />
            </ListItemIcon>
            Download
          </MenuItem>,
          <MenuItem key="duplicate" onClick={() => handleAction("duplicate")}>
            <ListItemIcon>
              <FileCopy fontSize="small" />
            </ListItemIcon>
            Duplicate
          </MenuItem>,
        ]}

        <Divider />

        <MenuItem onClick={() => handleAction("archive")}>
          <ListItemIcon>
            <Archive fontSize="small" />
          </ListItemIcon>
          Archive
        </MenuItem>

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
    </>
  );
};

const CVList: React.FC<CVListProps> = ({
  onCvSelect,
  selectedCvId,
  showSnackbar,
}) => {
  const {
    fetchCvs,
    updateCvMetadata,
    deleteCv,
    archiveCv,
    duplicateCv,
    getCvDownloadUrl,
  } = useApiClient();
  const [cvs, setCvs] = useState<CvMetadata[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [cvToDelete, setCvToDelete] = useState<CvMetadata | null>(null);

  const pageSize = 10;

  const loadCvs = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchCvs({
        page,
        limit: pageSize,
      });
      const paginatedList = response.data as PaginatedCvList;
      setCvs(paginatedList.data);
      setTotalPages(Math.ceil(paginatedList.total / pageSize));
    } catch (err) {
      setError("Failed to fetch CVs. Please try again later.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [fetchCvs, page]);

  useEffect(() => {
    loadCvs();
  }, [loadCvs]);

  const performAction = async (
    action: string,
    apiCall: () => Promise<unknown>
  ) => {
    setLoadingAction(action);
    try {
      await apiCall();
      showSnackbar(`CV successfully ${action}ed.`, "success");
      loadCvs();
    } catch (error) {
      console.error(`Failed to ${action} CV`, error);
      showSnackbar(`Failed to ${action} CV.`, "error");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleAction = async (action: string, cv: CvMetadata) => {
    switch (action) {
      case "favorite":
        performAction("favorite", () =>
          updateCvMetadata(cv.id, { is_favorite: !cv.is_favorite })
        );
        break;
      case "download":
        performAction("download", async () => {
          const result = await getCvDownloadUrl(cv.id);
          window.open(result.data.downloadUrl, "_blank");
        });
        break;
      case "edit":
        console.log("Edit", cv.id);
        break;
      case "duplicate":
        performAction("duplicate", () => duplicateCv(cv.id));
        break;
      case "archive":
        performAction("archive", () => archiveCv(cv.id));
        break;
      case "delete":
        setCvToDelete(cv);
        setDeleteDialogOpen(true);
        break;
    }
  };

  const handleDelete = () => {
    if (cvToDelete) {
      performAction("delete", () => deleteCv(cvToDelete.id));
      setDeleteDialogOpen(false);
      setCvToDelete(null);
    }
  };

  if (loading && cvs.length === 0) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {/* CV List */}
        <Box sx={{ flexGrow: 1, overflow: "auto", px: 2 }}>
          {cvs.length === 0 ? (
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                py: 4,
                textAlign: "center",
              }}
            >
              <Description
                sx={{ fontSize: 48, color: "text.secondary", mb: 2 }}
              />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No CVs Found
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Create your first CV to get started.
              </Typography>
            </Box>
          ) : (
            <List sx={{ py: 1 }}>
              {cvs.map((cv) => (
                <CVItem
                  key={cv.id}
                  cv={cv}
                  isSelected={selectedCvId === cv.id}
                  onSelect={onCvSelect}
                  onAction={handleAction}
                />
              ))}
            </List>
          )}
        </Box>

        {/* Pagination */}
        {totalPages > 1 && (
          <Box
            sx={{
              p: 2,
              borderTop: 1,
              borderColor: "divider",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <Pagination
              count={totalPages}
              page={page}
              onChange={(_, newPage) => setPage(newPage)}
              size="small"
              color="primary"
            />
          </Box>
        )}
      </Box>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the CV {`"${cvToDelete?.cv_name}"`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleDelete}
            color="error"
            disabled={!!loadingAction}
          >
            {loadingAction === "delete" ? (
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

export default CVList;
