"use client";

import React, { useState, useMemo } from "react";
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
  VolunteerExperienceItem as VolunteerExperienceItemType,
  ProfileSectionState,
} from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger"; // Assuming logger is configured
// Assume mappers will be created similar to experienceMappers
import {
  mapToCreateVolunteerExperienceDto,
  mapToUpdateVolunteerExperienceDto,
  // mapBackendVolunteerExperienceToFrontend, // Not strictly needed if API response matches ItemType
} from "@/types/mappers/volunteerExperienceMappers";

import { FormModal, EmptyState } from "@/components/features/profile/shared";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism"; // Icon for Volunteer Experience
import AddIcon from "@mui/icons-material/Add";

import VolunteerExperienceItemForm from "./VolunteerExperienceItemForm";
import { VolunteerExperienceItemFormData } from "@/lib/validation/schemas/volunteerExperienceSchema";
import VolunteerExperienceItemCard from "./VolunteerExperienceItemCard"; // Ensured path and casing

interface VolunteerExperienceSectionProps {
  // This prop receives the specific part of the store state for this section
  sliceState: ProfileSectionState<VolunteerExperienceItemType[]>;
}

const VolunteerExperienceSection: React.FC<VolunteerExperienceSectionProps> = ({
  sliceState,
}) => {
  const {
    saveVolunteerExperienceSuccess,
    openVolunteerExperienceItemModal,
    closeVolunteerExperienceItemModal,
    acceptVolunteerExperienceSuggestion,
    discardVolunteerExperienceSuggestion,
    acceptVolunteerExperienceItem,
    revertVolunteerExperienceItem,
  } = useProfileStore((state) => state);

  const {
    workingCopy: volunteerExperiences,
    isItemModalOpen,
    editingItemId,
    importSuggestions,
  } = sliceState;

  const {
    addVolunteerExperienceItem,
    updateVolunteerExperienceItem,
    deleteVolunteerExperienceItem,
    bulkUpdateVolunteerExperience,
  } = useApiClient();

  const editingVolunteerExperience = useMemo(() => {
    if (!editingItemId || !volunteerExperiences) return null;
    return (
      volunteerExperiences.find((item) => item.id === editingItemId) || null
    );
  }, [editingItemId, volunteerExperiences]);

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

  // Called by card's edit button
  const handleOpenModal = (item?: VolunteerExperienceItemType) => {
    openVolunteerExperienceItemModal(item?.id);
  };

  // Called by modal's close button or after successful submission
  const handleCloseModal = () => {
    closeVolunteerExperienceItemModal();
  };

  const handleAiSyncItem = async (item: VolunteerExperienceItemType) => {
    logger.debug("Attempting AI Sync for volunteer item:", item);
    showSnackbar(
      `AI Sync for "${item.role}" at "${item.organization}" (feature in progress).`,
      "info"
    );
  };

  const handleFormSubmit = async (
    formData: VolunteerExperienceItemFormData
  ) => {
    setIsSubmitting(true);
    try {
      const volunteerExperienceItem: VolunteerExperienceItemType = {
        ...formData,
        id:
          formData.id ||
          (editingVolunteerExperience
            ? editingVolunteerExperience.id
            : `temp-${Date.now()}`),
        cause: formData.cause || "",
        description: formData.description || "",
        display_order: formData.display_order || 0,
        metadata: formData.metadata || {},
      };

      let savedItem: VolunteerExperienceItemType;
      if (editingVolunteerExperience && editingVolunteerExperience.id) {
        const dtoData = mapToUpdateVolunteerExperienceDto(
          volunteerExperienceItem
        );
        savedItem = await updateVolunteerExperienceItem(
          editingVolunteerExperience.id,
          dtoData
        );
        const updatedList = (volunteerExperiences || []).map((item) =>
          item.id === savedItem.id ? savedItem : item
        );
        saveVolunteerExperienceSuccess(updatedList);
        showSnackbar("Volunteer experience updated successfully!", "success");
      } else {
        const dtoData = mapToCreateVolunteerExperienceDto(
          volunteerExperienceItem,
          (volunteerExperiences || []).length
        );
        savedItem = await addVolunteerExperienceItem(dtoData);
        const newList = [...(volunteerExperiences || []), savedItem];
        saveVolunteerExperienceSuccess(newList);
        showSnackbar("Volunteer experience added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save volunteer experience item:", error);
      showSnackbar(
        `Failed to save volunteer experience: ${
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
      // setVolunteerExperienceLoading(true); // Handled by isSubmitting or local loading state if needed
      try {
        await deleteVolunteerExperienceItem(itemToDeleteId);
        const updatedList = (volunteerExperiences || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        saveVolunteerExperienceSuccess(updatedList); // Update store with the full new list
        showSnackbar("Volunteer experience deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete volunteer experience item:", {
          itemId: itemToDeleteId,
          error,
        });
        // setVolunteerExperienceError( (error instanceof Error ? error.message : "Unknown error"));
        showSnackbar(
          `Failed to delete volunteer experience: ${
            error instanceof Error ? error.message : "Unknown error"
          }`,
          "error"
        );
      } finally {
        // setVolunteerExperienceLoading(false);
      }
    }
    handleCloseConfirmDialog();
  };

  // Note: EmptyState and SectionHeader are typically handled by a parent component
  // like ProfileSectionEditor in the Experience section. This component will just render items.

  const updatedSuggestionIds = useMemo(
    () => new Set(importSuggestions?.updatedItems.map((item) => item.id) || []),
    [importSuggestions]
  );

  const visibleVolunteerExperiences = useMemo(
    () =>
      (volunteerExperiences || []).filter(
        (item) => !updatedSuggestionIds.has(item.id)
      ),
    [volunteerExperiences, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent =
    visibleVolunteerExperiences.length > 0 || hasSuggestions;

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <EmptyState
          icon={VolunteerActivismIcon}
          title="No volunteer experience added yet"
          subtitle="Showcase your contributions by adding your volunteer experience."
          action={{
            label: "Add Volunteer Experience",
            onClick: () => handleOpenModal(),
            icon: AddIcon,
          }}
        />
      ) : (
        <>
          {visibleVolunteerExperiences.map((item, index) => (
            <VolunteerExperienceItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={() => handleOpenModal(item)}
              onDelete={() => handleOpenConfirmDialog(item.id)}
              onAiSync={handleAiSyncItem}
              onAccept={async (id) => {
                try {
                  await acceptVolunteerExperienceItem(id, bulkUpdateVolunteerExperience);
                  showSnackbar("Changes saved successfully!", "success");
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("volunteerExperience", id);
                } catch (error) {
                  logger.error("Failed to accept volunteer experience item:", error);
                  showSnackbar(
                    `Failed to save changes: ${
                      error instanceof Error ? error.message : "Unknown error"
                    }`,
                    "error"
                  );
                }
              }}
              onDiscard={async (id) => {
                try {
                  await revertVolunteerExperienceItem(id, bulkUpdateVolunteerExperience);
                  showSnackbar("Changes reverted successfully!", "success");
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("volunteerExperience", id);
                } catch (error) {
                  logger.error("Failed to revert volunteer experience item:", error);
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
            <VolunteerExperienceItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={() => handleOpenModal(item)}
              onDelete={() => handleOpenConfirmDialog(item.id)}
              onAiSync={handleAiSyncItem}
              suggestionType="new"
              onAccept={(id) => acceptVolunteerExperienceSuggestion(id, "new")}
              onDiscard={(id) =>
                discardVolunteerExperienceSuggestion(id, "new")
              }
            />
          ))}
          {importSuggestions?.updatedItems.map((item, index) => (
            <VolunteerExperienceItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={() => handleOpenModal(item)}
              onDelete={() => handleOpenConfirmDialog(item.id)}
              onAiSync={handleAiSyncItem}
              suggestionType="updated"
              onAccept={(id) =>
                acceptVolunteerExperienceSuggestion(id, "updated")
              }
              onDiscard={(id) =>
                discardVolunteerExperienceSuggestion(id, "updated")
              }
            />
          ))}
        </>
      )}

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={handleCloseModal}
        title={
          editingVolunteerExperience
            ? "Edit Volunteer Experience"
            : "Add Volunteer Experience"
        }
        subtitle={
          editingVolunteerExperience
            ? "Update your volunteer experience details."
            : "Add a new volunteer role to your profile."
        }
        icon={VolunteerActivismIcon}
        ariaTitleId="volunteer-item-modal-title"
        ariaDescriptionId="volunteer-item-modal-description"
      >
        <VolunteerExperienceItemForm
          initialData={editingVolunteerExperience}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseModal}
          isLoading={isSubmitting}
        />
      </FormModal>

      <Dialog
        open={isConfirmDeleteDialogOpen}
        onClose={handleCloseConfirmDialog}
        aria-labelledby="alert-dialog-title-volunteer"
        aria-describedby="alert-dialog-description-volunteer"
      >
        <DialogTitle id="alert-dialog-title-volunteer">
          {"Confirm Deletion"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description-volunteer">
            Are you sure you want to delete this volunteer experience item? This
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

export default VolunteerExperienceSection;
