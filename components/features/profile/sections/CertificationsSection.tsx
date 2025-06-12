import React, { useMemo, useState } from "react"; // Import useMemo and useState
import { Typography, CircularProgress, Snackbar, Alert } from "@mui/material"; // Added Snackbar and Alert
import type { AlertColor } from "@mui/material/Alert"; // Added AlertColor
import { useProfileStore } from "@/store/profileStore";
import { useApiClient } from "@/hooks/useApiClient";
import {
  CertificationItem as CertificationItemType,
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/store/profileSlices/types";
import {
  mapToCreateCertificationDto,
  mapToUpdateCertificationDto,
} from "@/types/mappers/certificationMappers";
import CertificationItemCard from "./CertificationItemCard";
import CertificationItemForm from "./CertificationItemForm";
import FormModal from "../shared/FormModal";
import logger from "@/lib/logger";
import { ProfileSectionState } from "@/store/profileSlices/types";

interface CertificationsSectionProps {
  sliceState: ProfileSectionState<CertificationItemType[]>;
}

const CertificationsSection: React.FC<CertificationsSectionProps> = ({
  sliceState,
}) => {
  // Select necessary actions from the store
  const {
    openCertificationItemModal,
    closeCertificationItemModal,
    addCertificationItem,
    updateCertificationItem,
    deleteCertificationItem,
    persistCertificationsChanges,
  } = useProfileStore();

  // Destructure from the passed sliceState prop
  const {
    workingCopy = [],
    isLoading = false,
    error = null,
    isItemModalOpen = false,
    editingItemId = null,
  } = sliceState;

  const apiClient = useApiClient();
  const [isSaving, setIsSaving] = useState(false); // Use useState from React import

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

  // Memoize editingItem to stabilize initialData for the form
  const editingItem = useMemo(() => {
    if (!editingItemId || !workingCopy) return null;
    return workingCopy.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, workingCopy]);

  const handleOpenModal = (itemId?: string) => {
    openCertificationItemModal(itemId);
  };

  const handleCloseModal = () => {
    closeCertificationItemModal();
  };

  const handleSaveItem = async (formData: Partial<CertificationItemType>) => {
    setIsSaving(true);
    try {
      if (editingItemId) {
        const dto = mapToUpdateCertificationDto(formData);
        const updatedItem = await apiClient.updateCertificationItem(
          editingItemId,
          dto as UpdateCertificationItemDto
        );
        // This part needs to align with how educationSlice updates the store
        // Option 1: Update store via individual item update + persist (current)
        updateCertificationItem(editingItemId, updatedItem);
        persistCertificationsChanges();
        // Option 2: Construct new list and use a 'markPersisted' type action (like education)
        // const updatedList = workingCopy.map(item => item.id === updatedItem.id ? updatedItem : item);
        // markCertificationsPersisted(updatedList); // This action would need to exist
        logger.debug("Certification item updated successfully", updatedItem);
        showSnackbar("Certification item updated successfully!", "success");
      } else {
        const dto = mapToCreateCertificationDto(
          formData as CertificationItemType
        );
        const newItem = await apiClient.addCertificationItem(
          dto as CreateCertificationItemDto
        );
        // Option 1:
        addCertificationItem(newItem);
        persistCertificationsChanges();
        // Option 2:
        // const newList = [...workingCopy, newItem];
        // markCertificationsPersisted(newList);
        logger.debug("Certification item added successfully", newItem);
        showSnackbar("Certification item added successfully!", "success");
      }
      handleCloseModal();
    } catch (err) {
      logger.error("Failed to save certification item", err);
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      showSnackbar(
        `Failed to save certification item: ${errorMessage}`,
        "error"
      );
      // Optionally, set an error state to display in the form or section
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (window.confirm("Are you sure you want to delete this certification?")) {
      try {
        await apiClient.deleteCertificationItem(itemId);
        // Option 1:
        deleteCertificationItem(itemId);
        persistCertificationsChanges();
        // Option 2:
        // const updatedList = workingCopy.filter(item => item.id !== itemId);
        // markCertificationsPersisted(updatedList);
        logger.info("Certification item deleted successfully", itemId);
        showSnackbar("Certification item deleted successfully!", "success");
      } catch (err) {
        logger.error("Failed to delete certification item", err);
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error";
        showSnackbar(
          `Failed to delete certification item: ${errorMessage}`,
          "error"
        );
      }
    }
  };

  // editingItem is now memoized above

  if (isLoading && !workingCopy.length) {
    return <CircularProgress />;
  }

  // If ProfileSectionEditor handles loading and empty states, these can be removed or simplified.
  // For now, keeping a basic loading indicator.
  if (isLoading && !workingCopy.length) {
    return <CircularProgress />;
  }

  // The ProfileSectionEditor will handle the "EmptyState" based on itemCount.
  // The SectionHeader is also handled by ProfileSectionEditor.

  return (
    <React.Fragment>
      {error && (
        <Typography color="error" sx={{ mb: 2 }}>
          Error loading certifications: {error}
        </Typography>
      )}

      {workingCopy.map((item: CertificationItemType, index: number) => (
        <CertificationItemCard
          key={item.id}
          item={item}
          index={index} // Pass index to ItemCard
          onEdit={() => handleOpenModal(item.id)}
          onDelete={() => handleDeleteItem(item.id)}
        />
      ))}

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={handleCloseModal}
        title={editingItemId ? "Edit Certification" : "Add New Certification"}
      >
        <CertificationItemForm
          initialData={editingItem || {}}
          onSave={handleSaveItem}
          onCancel={handleCloseModal}
          isSaving={isSaving}
        />
      </FormModal>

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

export default CertificationsSection;
