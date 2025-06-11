"use client";

import React, { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Snackbar from "@mui/material/Snackbar";
import Alert, { AlertColor } from "@mui/material/Alert";

import { useProfileStore } from "@/store/profileStore";
import {
  EducationItem,
  ProfileSectionState,
} from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import logger from "@/lib/logger";
// TODO: Create and import mappers for EducationItem
// import {
//   mapToCreateEducationDto,
//   mapToUpdateEducationDto,
// } from "@/types/mappers/educationMappers";

import { FormModal } from "@/components/features/profile/shared";
import SchoolIcon from "@mui/icons-material/School"; // Icon for Education

import EducationItemForm from "./EducationItemForm";
import EducationItemCard from "./EducationItemCard";

interface EducationSectionProps {
  sliceState: ProfileSectionState<EducationItem[]>;
}

const EducationSection: React.FC<EducationSectionProps> = ({ sliceState }) => {
  const { markEducationPersisted } = useProfileStore();
  const { workingCopy: educationItems } = sliceState;

  // TODO: Implement API client methods for education
  // const { addEducationItem, updateEducationItem, deleteEducationItem } = useApiClient();
  // Placeholder API client methods - replace with actual implementations
  const addEducationItem = async (item: any) => {
    logger.info("Placeholder: addEducationItem", item);
    return { ...item, id: `server-${Date.now()}` };
  };
  const updateEducationItem = async (id: string, item: any) => {
    logger.info("Placeholder: updateEducationItem", { id, item });
    return { ...item, id };
  };
  const deleteEducationItem = async (id: string) => {
    logger.info("Placeholder: deleteEducationItem", id);
    return;
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEducation, setEditingEducation] =
    useState<EducationItem | null>(null);
  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] =
    useState(false);
  const [itemToDeleteId, setItemToDeleteId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const handleOpenModal = (item?: EducationItem) => {
    setEditingEducation(item || null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setEditingEducation(null);
    setIsModalOpen(false);
  };

  const handleAiSyncItem = async (item: EducationItem) => {
    logger.info("Attempting AI Sync for education item:", item);
    showSnackbar(
      `AI Sync for "${item.institution_name}" (feature in progress).`,
      "info"
    );
  };

  const handleFormSubmit = async (formData: EducationItem) => {
    setIsSubmitting(true);
    try {
      if (editingEducation && editingEducation.id) {
        // const dtoData = mapToUpdateEducationDto(formData); // TODO: Use actual mapper
        const dtoData = formData; // Placeholder
        const updatedItem = await updateEducationItem(
          editingEducation.id,
          dtoData
        );
        const updatedList = (educationItems || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        markEducationPersisted(updatedList);
        showSnackbar("Education item updated successfully!", "success");
      } else {
        // const dtoData = mapToCreateEducationDto( // TODO: Use actual mapper
        //   formData as EducationItem,
        //   (educationItems || []).length || 0
        // );
        const dtoData = formData; // Placeholder
        const newItem = await addEducationItem(dtoData);
        const newList = [...(educationItems || []), newItem];
        markEducationPersisted(newList);
        showSnackbar("Education item added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save education item via API:", error);
      showSnackbar(
        `Failed to save education item: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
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
        await deleteEducationItem(itemToDeleteId);
        const updatedList = (educationItems || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        markEducationPersisted(updatedList);
        showSnackbar("Education item deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete education item via API:", {
          itemId: itemToDeleteId,
          error,
        });
        showSnackbar(
          `Failed to delete education item: ${
            error instanceof Error ? error.message : "Unknown error"
          }`,
          "error"
        );
      }
    }
    handleCloseConfirmDialog();
  };

  return (
    <React.Fragment>
      {(educationItems || [])?.map((item, index) => (
        <EducationItemCard
          key={item.id}
          item={item}
          index={index}
          onEdit={handleOpenModal}
          onDelete={handleOpenConfirmDialog}
          onAiSync={handleAiSyncItem}
        />
      ))}

      <FormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingEducation ? "Edit Education" : "Add Education"}
        subtitle={
          editingEducation
            ? "Update your educational qualifications."
            : "Add a new educational qualification to your profile."
        }
        icon={SchoolIcon}
        ariaTitleId="education-item-modal-title"
        ariaDescriptionId="education-item-modal-description"
      >
        <EducationItemForm
          initialData={editingEducation}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseModal}
          isLoading={isSubmitting}
        />
      </FormModal>

      <Dialog
        open={isConfirmDeleteDialogOpen}
        onClose={handleCloseConfirmDialog}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle id="alert-dialog-title">{"Confirm Deletion"}</DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            Are you sure you want to delete this education item? This action
            cannot be undone.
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
    </React.Fragment>
  );
};

export default EducationSection;
