"use client";

import React, { useState, useMemo } from "react"; // Added useMemo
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
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";
import {
  mapToCreateEducationDto,
  mapToUpdateEducationDto,
} from "@/types/mappers/educationMappers";

import { FormModal, EmptyState } from "@/components/features/profile/shared";
import SchoolIcon from "@mui/icons-material/School"; // Icon for Education
import AddIcon from "@mui/icons-material/Add";

import EducationItemForm from "./EducationItemForm";
import { EducationItemFormData } from "@/lib/validation/schemas/educationSchema";
import EducationItemCard from "./EducationItemCard";

interface EducationSectionProps {
  sliceState: ProfileSectionState<EducationItem[]>;
}

const EducationSection: React.FC<EducationSectionProps> = ({ sliceState }) => {
  const {
    saveEducationSuccess,
    openEducationItemModal,
    closeEducationItemModal,
    acceptEducationSuggestion,
    discardEducationSuggestion,
    acceptEducationItem,
    revertEducationItem,
  } = useProfileStore();
  const {
    workingCopy: educationItems,
    editingItemId,
    importSuggestions,
  } = sliceState;
  const isItemModalOpen = useProfileStore(
    (state) => state.education.isItemModalOpen
  );

  const { addEducationItem, updateEducationItem, deleteEducationItem, bulkUpdateEducation } =
    useApiClient();

  // Derive editingEducation from editingItemId and educationItems
  const editingEducation = useMemo(() => {
    if (!editingItemId || !educationItems) return null;
    return educationItems.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, educationItems]);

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
    openEducationItemModal(item?.id);
  };

  const handleCloseModal = () => {
    closeEducationItemModal();
  };

  const handleAiSyncItem = async (item: EducationItem) => {
    logger.debug("Attempting AI Sync for education item:", item);
    showSnackbar(
      `AI Sync for "${item.institution_name}" (feature in progress).`,
      "info"
    );
  };

  const handleFormSubmit = async (formData: EducationItemFormData) => {
    setIsSubmitting(true);
    try {
      const educationItem: EducationItem = {
        ...formData,
        id:
          formData.id ||
          (editingEducation ? editingEducation.id : `temp-${Date.now()}`),
        field_of_study: formData.field_of_study || "",
        display_order: formData.display_order || 0,
      };

      if (editingEducation && editingEducation.id) {
        const dtoData = mapToUpdateEducationDto(
          editingEducation.id,
          educationItem
        );
        const updatedItem = await updateEducationItem(
          editingEducation.id,
          dtoData
        );
        const updatedList = (educationItems || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        saveEducationSuccess(updatedList);
        showSnackbar("Education item updated successfully!", "success");
      } else {
        const dtoData = mapToCreateEducationDto(
          educationItem,
          (educationItems || []).length || 0
        );
        const newItem = await addEducationItem(dtoData);
        const newList = [...(educationItems || []), newItem];
        saveEducationSuccess(newList);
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
        saveEducationSuccess(updatedList);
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

  const updatedSuggestionIds = useMemo(
    () => new Set(importSuggestions?.updatedItems.map((item) => item.id) || []),
    [importSuggestions]
  );

  const visibleEducationItems = useMemo(
    () =>
      (educationItems || []).filter(
        (item) => !updatedSuggestionIds.has(item.id)
      ),
    [educationItems, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent = visibleEducationItems.length > 0 || hasSuggestions;

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <EmptyState
          icon={SchoolIcon}
          title="No education added yet"
          subtitle="Showcase your academic background by adding your education."
          action={{
            label: "Add Education",
            onClick: () => handleOpenModal(),
            icon: AddIcon,
          }}
        />
      ) : (
        <>
          {visibleEducationItems.map((item, index) => (
            <EducationItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAiSync={handleAiSyncItem}
              onAccept={async (id) => {
                try {
                  // Accept the changes and persist to database
                  await acceptEducationItem(id, bulkUpdateEducation);
                  // Clear the recently updated flag
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("education", id);
                  showSnackbar("Changes accepted and saved successfully!", "success");
                } catch (error) {
                  logger.error("Failed to accept education changes:", error);
                  showSnackbar(
                    `Failed to accept changes: ${
                      error instanceof Error ? error.message : "Unknown error"
                    }`,
                    "error"
                  );
                }
              }}
              onDiscard={async (id) => {
                try {
                  // Revert the changes to original state and persist to database
                  await revertEducationItem(id, bulkUpdateEducation);
                  // Clear the recently updated flag
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("education", id);
                  showSnackbar("Changes reverted successfully!", "success");
                } catch (error) {
                  logger.error("Failed to revert education changes:", error);
                  showSnackbar(
                    `Failed to revert changes: ${
                      error instanceof Error ? error.message : "Unknown error"
                    }`,
                    "error"
                  );
                }
              }}
            />
          ))}
          {importSuggestions?.newItems.map((item, index) => (
            <EducationItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAiSync={handleAiSyncItem}
              suggestionType="new"
              onAccept={(id) => acceptEducationSuggestion(id, "new")}
              onDiscard={(id) => discardEducationSuggestion(id, "new")}
            />
          ))}
          {importSuggestions?.updatedItems.map((item, index) => (
            <EducationItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAiSync={handleAiSyncItem}
              suggestionType="updated"
              onAccept={(id) => acceptEducationSuggestion(id, "updated")}
              onDiscard={(id) => discardEducationSuggestion(id, "updated")}
            />
          ))}
        </>
      )}

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={closeEducationItemModal}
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
          onCancel={closeEducationItemModal}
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
