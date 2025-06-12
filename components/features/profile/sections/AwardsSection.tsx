import React, { useState } from "react";
import { useProfileStore } from "@/store/profileStore";
import {
  AwardItem,
  CreateAwardDto,
  UpdateAwardDto,
  ProfileSectionState,
} from "@/store/profileSlices/types";
import AwardItemCard from "./AwardItemCard";
import AwardItemForm from "./AwardItemForm";
import FormModal from "../shared/FormModal";
import EmptyState from "../shared/EmptyState";
import logger from "@/lib/logger";
import { Box, CircularProgress, Snackbar, Alert } from "@mui/material";
import { useApiClient } from "@/hooks/useApiClient";

interface AwardsSectionProps {
  sliceState: ProfileSectionState<AwardItem[]>;
}

interface SnackbarState {
  open: boolean;
  message: string;
  severity: "success" | "error" | "info" | "warning";
}

const AwardsSection: React.FC<AwardsSectionProps> = ({ sliceState }) => {
  const [snackbar, setSnackbar] = useState<SnackbarState>({
    open: false,
    message: "",
    severity: "info",
  });
  const [isSubmitting, setIsSubmitting] = useState(false); // For form submission loading state

  const apiClient = useApiClient();

  const {
    // Slice actions are now synchronous setters
    addAward: addAwardToStore,
    updateAward: updateAwardInStore,
    deleteAward: deleteAwardFromStore,
    openAwardItemModal,
    closeAwardItemModal,
    setAwardsLoading,
    setAwardsError,
  } = useProfileStore();

  const { workingCopy, isLoading, error, isItemModalOpen, editingItemId } =
    sliceState;

  const editingAward = editingItemId
    ? workingCopy.find((award) => award.id === editingItemId)
    : null;

  const showSnackbar = (
    message: string,
    severity: SnackbarState["severity"]
  ) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = (
    event?: React.SyntheticEvent | Event,
    reason?: string
  ) => {
    if (reason === "clickaway") return;
    setSnackbar({ ...snackbar, open: false });
  };

  const handleEdit = (id: string) => {
    logger.info(`AwardsSection: Opening modal to edit award ${id}.`);
    openAwardItemModal(id);
  };

  const handleDelete = async (id: string) => {
    logger.info(`AwardsSection: Attempting to delete award ${id}.`);
    setAwardsLoading(true);
    try {
      await apiClient.deleteAwardItem(id);
      deleteAwardFromStore(id); // Update local store after successful API call
      showSnackbar("Award deleted successfully", "success");
      logger.info(`Award ${id} deleted.`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      logger.error(
        `AwardsSection: Failed to delete award ${id}: ${errorMsg}`,
        error
      );
      setAwardsError(errorMsg); // Set error in store
      showSnackbar(errorMsg, "error");
    } finally {
      setAwardsLoading(false);
    }
  };

  const handleFormSubmit = async (data: CreateAwardDto | UpdateAwardDto) => {
    logger.info("AwardsSection: Form submitted.", { editingItemId, data });
    setIsSubmitting(true);
    setAwardsLoading(true); // Set loading state in the store
    try {
      if (editingItemId) {
        const updatedItemFromApi = await apiClient.updateAwardItem(
          editingItemId,
          data as UpdateAwardDto
        );
        // const frontendUpdatedItem = mapBackendAwardToFrontend(updatedItemFromApi); // Use if API DTO differs
        updateAwardInStore(updatedItemFromApi); // Update store with API response
        showSnackbar("Award updated successfully", "success");
        logger.info(`Award ${editingItemId} updated.`);
      } else {
        const newItemFromApi = await apiClient.addAwardItem(
          data as CreateAwardDto
        );
        // const frontendNewItem = mapBackendAwardToFrontend(newItemFromApi); // Use if API DTO differs
        addAwardToStore(newItemFromApi); // Add API response to store
        showSnackbar("Award added successfully", "success");
        logger.info("New award added.");
      }
      closeAwardItemModal();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      logger.error(`AwardsSection: Form submission error: ${errorMsg}`, error);
      setAwardsError(errorMsg); // Set error in store
      showSnackbar(errorMsg, "error");
    } finally {
      setIsSubmitting(false);
      setAwardsLoading(false); // Clear loading state in the store
    }
  };

  if (isLoading && !isItemModalOpen) {
    // Show main loading only if modal is not open (form has its own)
    return (
      <Box sx={{ display: "flex", justifyContent: "center", my: 2 }}>
        <CircularProgress />
      </Box>
    );
  }

  // Error display is handled by ProfileSectionEditor via ProfileView if error is set in slice
  // Or, can display a specific error message here too.
  // For now, relying on ProfileSectionEditor's error display.

  return (
    <Box>
      {workingCopy && workingCopy.length > 0 ? (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 0 }}>
          {workingCopy.map((award, index) => (
            <AwardItemCard
              key={award.id}
              item={award}
              index={index}
              onEdit={() => handleEdit(award.id)}
              onDelete={() => handleDelete(award.id)}
            />
          ))}
        </Box>
      ) : (
        !isLoading &&
        !error && (
          <EmptyState
            title="No awards or honors have been added."
            subtitle="Use the 'Add New' button in the section header to add your first award."
          />
        )
      )}

      {isItemModalOpen && (
        <FormModal
          title={editingItemId ? "Edit Award" : "Add New Award"}
          isOpen={isItemModalOpen}
          onClose={closeAwardItemModal}
        >
          <AwardItemForm
            initialData={editingAward}
            onSubmit={handleFormSubmit}
            onCancel={closeAwardItemModal}
            isEditMode={!!editingItemId}
            isSubmitting={isSubmitting} // Pass submitting state to form
          />
        </FormModal>
      )}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AwardsSection;
