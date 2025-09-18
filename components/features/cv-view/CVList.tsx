"use client";

import React, { useState } from "react";
import useSWR from "swr";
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
  Divider,
  ListItemIcon,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
  useTheme,
} from "@mui/material";
import { stylePatterns, getColorWithOpacity } from "@/styles/themeUtils";
import {
  MoreVert,
  Favorite,
  FavoriteBorder,
  Download,
  FileCopy,
  Archive,
  Delete,
  Description,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "./types/cv.types";
import { AlertColor } from "@mui/material/Alert";
import { fetcherCvs } from "@/lib/swrFetchers";
import { useCvActions } from "@/hooks/useCvActions";

interface CVListProps {
  onCvSelect: (cv: CvMetadata) => void;
  selectedCvId?: string | null;
  showSnackbar: (message: string, severity?: AlertColor) => void;
  searchQuery?: string;
}

interface CVItemProps {
  cv: CvMetadata;
  isSelected: boolean;
  onSelect: (cv: CvMetadata) => void;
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

  const theme = useTheme();

  return (
    <>
      <ListItem
        disablePadding
        sx={{
          bgcolor: isSelected
            ? getColorWithOpacity(theme, "primary.main", 0.08)
            : "transparent",
          borderRadius: theme.shape.borderRadius,
          mb: 0.5,
          ...stylePatterns.interactive(theme),
        }}
      >
        <ListItemButton
          onClick={() => onSelect(cv)}
          sx={{
            borderRadius: theme.shape.borderRadius,
            py: 1.5,
            px: 2,
          }}
        >
          <ListItemIcon sx={{ minWidth: 36 }}>
            <Description color={isSelected ? "primary" : "secondary"} />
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
                  sx={{
                    fontSize: "0.7rem",
                    height: theme.spacing(2.5),
                  }}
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
            ...stylePatterns.card(theme),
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
  searchQuery = "",
}) => {
  const theme = useTheme();
  const {
    data: cvs,
    error,
    isLoading,
  } = useSWR<CvMetadata[]>("/api/v1/cvs?page=1&limit=100", fetcherCvs);
  const { toggleFavorite, downloadCv, duplicateCv, archiveCv, deleteCv } =
    useCvActions();

  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [cvToAction, setCvToAction] = useState<CvMetadata | null>(null);

  const handleAction = async (action: string, cv: CvMetadata) => {
    setLoadingAction(action);
    setCvToAction(cv);
    switch (action) {
      case "favorite":
        await toggleFavorite(cv.id, cv.is_favorite ?? false);
        break;
      case "download":
        await downloadCv(cv.id);
        break;
      case "duplicate":
        await duplicateCv(cv.id);
        break;
      case "archive":
        await archiveCv(cv.id);
        break;
      case "delete":
        setDeleteDialogOpen(true);
        break;
    }
    setLoadingAction(null);
  };

  const handleDeleteConfirm = async () => {
    if (cvToAction) {
      setLoadingAction("delete");
      await deleteCv(cvToAction.id);
      setDeleteDialogOpen(false);
      setCvToAction(null);
      setLoadingAction(null);
    }
  };

  if (isLoading && (!cvs || cvs.length === 0)) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error">{error.message}</Alert>
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {/* CV List */}
        <Box
          sx={{
            overflow: "auto",
            ...stylePatterns.contentArea(theme),
          }}
        >
          {!cvs || cvs.length === 0 ? (
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                height: "100%",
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
              {(cvs || [])
                .filter(
                  (cv) =>
                    cv.cv_name &&
                    cv.cv_name.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((cv) => (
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
      </Box>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the CV {`"${cvToAction?.cv_name}"`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleDeleteConfirm}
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
