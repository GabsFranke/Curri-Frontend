"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Divider from "@mui/material/Divider";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import Modal from "@mui/material/Modal";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Snackbar from "@mui/material/Snackbar";
import Alert, { AlertColor } from "@mui/material/Alert";

import { useProfileStore } from "@/store/profileStore";
import { ExperienceItem } from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import logger from "@/lib/logger";
import {
  mapToCreateExperienceDto,
  mapToUpdateExperienceDto,
} from "@/types/mappers/experienceMappers";

import ExperienceItemForm from "./ExperienceItemForm";

const ExperienceSection = () => {
  const {
    experience,
    loadExperience,
    addExperienceItemWorkingCopy,
    updateExperienceItemWorkingCopy,
    deleteExperienceItemWorkingCopy,
    revertExperience,
  } = useProfileStore();

  const {
    requestProfileSectionSuggestions,
    addExperienceItem,
    updateExperienceItem,
    deleteExperienceItem,
  } = useApiClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExperience, setEditingExperience] =
    useState<ExperienceItem | null>(null);
  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] =
    useState(false);
  const [itemToDeleteId, setItemToDeleteId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Snackbar state
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] =
    useState<AlertColor>("success");

  const showSnackbar = (message: string, severity: AlertColor) => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  const handleCloseSnackbar = (
    event?: React.SyntheticEvent | Event,
    reason?: string
  ) => {
    if (reason === "clickaway") {
      return;
    }
    setSnackbarOpen(false);
  };

  const handleOpenModal = (item?: ExperienceItem) => {
    setEditingExperience(item || null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setEditingExperience(null);
    setIsModalOpen(false);
  };

  const handleAiSync = async () => {
    if (!requestProfileSectionSuggestions) {
      logger.error("requestProfileSectionSuggestions is not available");
      return;
    }
    try {
      const suggestions = await requestProfileSectionSuggestions("experience");
      // TODO: Handle displaying suggestions and allowing user to incorporate them
      logger.info("AI suggestions for Experience received:", suggestions);
    } catch (error) {
      logger.error("Failed to sync AI suggestions for Experience:", error);
    }
  };

  const handleAiSyncItem = async (item: ExperienceItem) => {
    logger.info("Attempting AI Sync for item:", item);
    // TODO: Implement AI Sync functionality for individual item.
    // This will likely involve:
    // 1. Calling an API endpoint with the item data.
    // 2. The backend then interacts with an LLM/agent.
    // 3. Handling the response, which might be suggestions or an updated item.
    // 4. Updating the UI (e.g., opening a chat, showing suggestions, or updating the item in the store).
    showSnackbar(
      `AI Sync clicked for "${item.job_title} at ${item.company_name}". Feature not yet implemented.`,
      "info"
    );
  };

  const handleFormSubmit = async (formData: ExperienceItem) => {
    setIsSubmitting(true);
    try {
      if (editingExperience && editingExperience.id) {
        const dtoData = mapToUpdateExperienceDto(formData);
        const updatedItem = await updateExperienceItem(
          editingExperience.id,
          dtoData
        );
        updateExperienceItemWorkingCopy(editingExperience.id, updatedItem);
        logger.info(
          "Experience item updated successfully via API:",
          updatedItem
        );
        showSnackbar("Experience item updated successfully!", "success");
      } else {
        const dtoData = mapToCreateExperienceDto(
          formData as ExperienceItem,
          (experience.workingCopy as ExperienceItem[])?.length || 0
        );
        const newItem = await addExperienceItem(dtoData);
        addExperienceItemWorkingCopy(newItem);
        logger.info("Experience item added successfully via API:", newItem);
        showSnackbar("Experience item added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save experience item via API:", error);
      showSnackbar(
        "Failed to save experience item. Please try again.",
        "error"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenConfirmDialog = (id: string) => {
    setItemToDeleteId(id);
    setIsConfirmDeleteDialogOpen(true);
  };

  const handleCloseConfirmDialog = () => {
    setIsConfirmDeleteDialogOpen(false);
    setItemToDeleteId(null);
  };

  const handleConfirmDelete = async () => {
    if (itemToDeleteId) {
      try {
        await deleteExperienceItem(itemToDeleteId);
        deleteExperienceItemWorkingCopy(itemToDeleteId);
        logger.info(
          "Experience item deleted successfully via API:",
          itemToDeleteId
        );
        showSnackbar("Experience item deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete experience item via API:", {
          itemId: itemToDeleteId,
          error,
        });
        showSnackbar(
          "Failed to delete experience item. Please try again.",
          "error"
        );
      }
    }
    handleCloseConfirmDialog();
  };

  return (
    <Paper elevation={2} sx={{ p: { xs: 1.5, md: 2.5 }, mb: 3 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
        }}
      >
        <Typography variant="h5" component="h2">
          Work Experience
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<AddCircleOutlineIcon />}
            onClick={() => handleOpenModal()}
            sx={{ mr: 1 }}
          >
            Add New
          </Button>
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<AutorenewIcon />}
            onClick={handleAiSync}
          >
            AI Sync
          </Button>
        </Box>
      </Box>
      <Divider sx={{ mb: 2 }} />

      {experience.isLoading && <Typography>Loading experience...</Typography>}
      {experience.error && !experience.isLoading && (
        <Typography color="error" sx={{ mt: 2 }}>
          Error loading experience data: {experience.error}
        </Typography>
      )}

      {(experience.workingCopy as ExperienceItem[])?.length === 0 &&
        !experience.isLoading &&
        !experience.error && (
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            No work experience added yet. Click ${"Add New"} to get started.
          </Typography>
        )}

      {(experience.workingCopy as ExperienceItem[])?.map((item) => (
        <Paper key={item.id} variant="outlined" sx={{ p: 2, mb: 1.5 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 1,
            }}
          >
            <Box>
              <Typography variant="subtitle1" fontWeight="bold">
                {item.job_title} at {item.company_name}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mb: 0.5 }}
              >
                {item.startDate
                  ? new Date(item.startDate).toLocaleDateString()
                  : "N/A"}{" "}
                -
                {item.endDate
                  ? new Date(item.endDate).toLocaleDateString()
                  : "Present"}
                {item.location && ` | ${item.location}`}
              </Typography>
              <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>
                {item.description}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Tooltip title="AI Sync this item">
                <IconButton
                  size="small"
                  color="secondary"
                  onClick={() => handleAiSyncItem(item)}
                >
                  <AutorenewIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Edit item">
                <IconButton size="small" onClick={() => handleOpenModal(item)}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete item">
                <IconButton
                  size="small"
                  onClick={() => handleOpenConfirmDialog(item.id)}
                  color="error"
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </Paper>
      ))}

      <Modal
        open={isModalOpen}
        onClose={handleCloseModal}
        aria-labelledby="experience-item-modal-title"
        aria-describedby="experience-item-modal-description"
      >
        <ExperienceItemForm
          initialData={editingExperience}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseModal}
          isLoading={isSubmitting} // Pass the loading state
        />
      </Modal>

      <Dialog
        open={isConfirmDeleteDialogOpen}
        onClose={handleCloseConfirmDialog}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle id="alert-dialog-title">{"Confirm Deletion"}</DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            Are you sure you want to delete this work experience item? This
            action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseConfirmDialog}>Cancel</Button>
          <Button onClick={handleConfirmDelete} color="error" autoFocus>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbarSeverity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Paper>
  );
};

export default ExperienceSection;
