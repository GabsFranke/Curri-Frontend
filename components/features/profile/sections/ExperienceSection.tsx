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
  ExperienceItem,
  ProfileSectionState,
} from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";
import {
  mapToCreateExperienceDto,
  mapToUpdateExperienceDto,
} from "@/types/mappers/experienceMappers";

import { FormModal, EmptyState } from "@/components/features/profile/shared";
import WorkIcon from "@mui/icons-material/Work";
import AddIcon from "@mui/icons-material/Add";

import ExperienceItemForm from "./ExperienceItemForm";
import { ExperienceItemFormData } from "@/lib/validation/schemas/experienceSchema";
import ExperienceItemCard from "./ExperienceItemCard";

interface ExperienceSectionProps {
  sliceState: ProfileSectionState<ExperienceItem[]>;
}

const ExperienceSection: React.FC<ExperienceSectionProps> = ({
  sliceState,
}) => {
  // markExperiencePersisted is an action, so it's still selected from the store.
  // The data (workingCopy, isLoading, error, isItemModalOpen, editingItemId) comes from sliceState.
  const {
    saveExperienceSuccess,
    openExperienceItemModal,
    closeExperienceItemModal,
    acceptExperienceSuggestion,
    discardExperienceSuggestion,
    acceptExperienceItem,
    revertExperienceItem,
  } = useProfileStore();
  const {
    workingCopy: experienceItems,
    isItemModalOpen,
    editingItemId,
    importSuggestions,
  } = sliceState;

  const { addExperienceItem, updateExperienceItem, deleteExperienceItem, bulkUpdateExperience } =
    useApiClient();

  // Derive editingExperience from editingItemId and experienceItems
  const editingExperience = useMemo(() => {
    if (!editingItemId || !experienceItems) return null;
    return experienceItems.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, experienceItems]);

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
    openExperienceItemModal(item?.id);
  };

  const handleCloseModal = () => {
    closeExperienceItemModal();
  };

  // This might be called by ProfileSectionEditor's "AI Sync" button
  // const handleAiSyncSection = async () => { ... }

  const handleAiSyncItem = async (item: ExperienceItem) => {
    logger.debug("Attempting AI Sync for item:", item);
    // Actual implementation for item-specific AI sync
    showSnackbar(
      `AI Sync for "${item.job_title}" (feature in progress).`,
      "info"
    );
  };

  const handleFormSubmit = async (formData: ExperienceItemFormData) => {
    setIsSubmitting(true);
    try {
      const experienceItem: ExperienceItem = {
        ...formData,
        id:
          formData.id ||
          (editingExperience ? editingExperience.id : `temp-${Date.now()}`),
        description: formData.description || "",
        display_order: formData.display_order || 0,
      };

      if (editingExperience && editingExperience.id) {
        const dtoData = mapToUpdateExperienceDto(experienceItem);
        const updatedItem = await updateExperienceItem(
          editingExperience.id,
          dtoData
        );
        const updatedList = (experienceItems || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        saveExperienceSuccess(updatedList);
        showSnackbar("Experience item updated successfully!", "success");
      } else {
        const dtoData = mapToCreateExperienceDto(
          experienceItem,
          (experienceItems || []).length || 0
        );
        const newItem = await addExperienceItem(dtoData);
        const newList = [...(experienceItems || []), newItem];
        saveExperienceSuccess(newList);
        showSnackbar("Experience item added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save experience item via API:", error);
      showSnackbar(
        `Failed to save experience item: ${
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
        await deleteExperienceItem(itemToDeleteId);
        const updatedList = (experienceItems || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        saveExperienceSuccess(updatedList);
        showSnackbar("Experience item deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete experience item via API:", {
          itemId: itemToDeleteId,
          error,
        });
        showSnackbar(
          `Failed to delete experience item: ${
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

  const visibleExperienceItems = useMemo(
    () =>
      (experienceItems || []).filter(
        (item) => !updatedSuggestionIds.has(item.id)
      ),
    [experienceItems, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent = visibleExperienceItems.length > 0 || hasSuggestions;

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <EmptyState
          icon={WorkIcon}
          title="No work experience added yet"
          subtitle="Showcase your professional history by adding your work experience."
          action={{
            label: "Add Experience",
            onClick: () => handleOpenModal(),
            icon: AddIcon,
          }}
        />
      ) : (
        <>
          {/* Render existing items that are not being updated */}
          {visibleExperienceItems.map((item, index) => (
            <ExperienceItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAiSync={handleAiSyncItem}
              onAccept={async (id) => {
                try {
                  // Accept the changes and persist to database
                  await acceptExperienceItem(id, bulkUpdateExperience);
                  // Clear the recently updated flag
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("experience", id);
                  showSnackbar("Changes accepted and saved successfully!", "success");
                } catch (error) {
                  logger.error("Failed to accept experience changes:", error);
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
                  await revertExperienceItem(id, bulkUpdateExperience);
                  // Clear the recently updated flag
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("experience", id);
                  showSnackbar("Changes reverted successfully!", "success");
                } catch (error) {
                  logger.error("Failed to revert experience changes:", error);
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
          {/* Render new item suggestions */}
          {importSuggestions?.newItems.map((item, index) => (
            <ExperienceItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAiSync={handleAiSyncItem}
              suggestionType="new"
              onAccept={(id) => acceptExperienceSuggestion(id, "new")}
              onDiscard={(id) => discardExperienceSuggestion(id, "new")}
            />
          ))}
          {/* Render updated item suggestions */}
          {importSuggestions?.updatedItems.map((item, index) => (
            <ExperienceItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAiSync={handleAiSyncItem}
              suggestionType="updated"
              onAccept={(id) => acceptExperienceSuggestion(id, "updated")}
              onDiscard={(id) => discardExperienceSuggestion(id, "updated")}
            />
          ))}
        </>
      )}

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={closeExperienceItemModal}
        title={
          editingExperience ? "Edit Work Experience" : "Add Work Experience"
        }
        subtitle={
          editingExperience
            ? "Update your professional experience details."
            : "Add a new professional experience to your profile."
        }
        icon={WorkIcon}
        ariaTitleId="experience-item-modal-title"
        ariaDescriptionId="experience-item-modal-description"
      >
        <ExperienceItemForm
          initialData={editingExperience}
          onSubmit={handleFormSubmit}
          onCancel={closeExperienceItemModal}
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
    </React.Fragment>
  );
};

export default ExperienceSection;
