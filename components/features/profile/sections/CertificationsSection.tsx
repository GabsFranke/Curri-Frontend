import React, { useMemo, useState } from "react";
import {
  Snackbar,
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import type { AlertColor } from "@mui/material/Alert";
import { useProfileStore } from "@/store/profileStore";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import {
  CertificationItem as CertificationItemType,
  ProfileSectionState,
} from "@/store/profileSlices/types";
import {
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/lib/validation/schemas/certificationSchema";
import {
  mapToCreateCertificationDto,
  mapToUpdateCertificationDto,
} from "@/types/mappers/certificationMappers";
import CertificationItemCard from "./CertificationItemCard";
import CertificationItemForm from "./CertificationItemForm";
import { CertificationItemFormData } from "@/lib/validation/schemas/certificationSchema";
import FormModal from "../shared/FormModal";
import EmptyState from "../shared/EmptyState";
import logger from "@/lib/logger";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import AddIcon from "@mui/icons-material/Add";

interface CertificationsSectionProps {
  sliceState: ProfileSectionState<CertificationItemType[]>;
}

const CertificationsSection: React.FC<CertificationsSectionProps> = ({
  sliceState,
}) => {
  const {
    openCertificationItemModal,
    closeCertificationItemModal,
    saveCertificationsSuccess,
    acceptCertificationSuggestion,
    discardCertificationSuggestion,
    acceptCertificationItem,
    revertCertificationItem,
  } = useProfileStore();

  const {
    workingCopy = [],
    isItemModalOpen = false,
    editingItemId = null,
    importSuggestions,
  } = sliceState;

  const { bulkUpdateCertifications, updateCertificationItem, addCertificationItem, deleteCertificationItem } = useApiClient();
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] =
    useState(false);
  const [itemToDeleteId, setItemToDeleteId] = useState<string | null>(null);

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
    _event?: React.SyntheticEvent | Event,
    reason?: string
  ) => {
    if (reason === "clickaway") {
      return;
    }
    setSnackbarOpen(false);
  };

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

  const handleSaveItem = async (formData: CertificationItemFormData) => {
    setIsSaving(true);
    try {
      const certificationItem: CertificationItemType = {
        ...formData,
        id: formData.id || `temp-${Date.now()}`,
        display_order: formData.display_order || 0,
        issuing_organization: formData.issuing_organization || "",
      };

      let savedData;
      if (editingItemId) {
        const dto = mapToUpdateCertificationDto(
          editingItemId,
          certificationItem
        );
        const updatedItem = await updateCertificationItem(
          editingItemId,
          dto as UpdateCertificationItemDto
        );
        savedData = workingCopy.map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        logger.debug("Certification item updated successfully", updatedItem);
        showSnackbar("Certification item updated successfully!", "success");
      } else {
        const dto = mapToCreateCertificationDto(
          certificationItem as CertificationItemType
        );
        const newItem = await addCertificationItem(
          dto as CreateCertificationItemDto
        );
        savedData = [...workingCopy, newItem];
        logger.debug("Certification item added successfully", newItem);
        showSnackbar("Certification item added successfully!", "success");
      }
      saveCertificationsSuccess(savedData);
      handleCloseModal();
    } catch (err) {
      logger.error("Failed to save certification item", err);
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      showSnackbar(
        `Failed to save certification item: ${errorMessage}`,
        "error"
      );
    } finally {
      setIsSaving(false);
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
        await deleteCertificationItem(itemToDeleteId);
        const updatedList = workingCopy.filter(
          (item) => item.id !== itemToDeleteId
        );
        saveCertificationsSuccess(updatedList);
        logger.debug("Certification item deleted successfully", itemToDeleteId);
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
    handleCloseConfirmDialog();
  };

  const updatedSuggestionIds = useMemo(
    () => new Set(importSuggestions?.updatedItems.map((item) => item.id) || []),
    [importSuggestions]
  );

  const visibleCertificationItems = useMemo(
    () =>
      (workingCopy || []).filter((item) => !updatedSuggestionIds.has(item.id)),
    [workingCopy, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent =
    visibleCertificationItems.length > 0 || hasSuggestions;

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <EmptyState
          icon={CardMembershipIcon}
          title="No certifications added yet"
          subtitle="Showcase your qualifications by adding your certifications."
          action={{
            label: "Add Certification",
            onClick: () => handleOpenModal(),
            icon: AddIcon,
          }}
        />
      ) : (
        <>
          {visibleCertificationItems.map(
            (item: CertificationItemType, index: number) => (
              <CertificationItemCard
                key={item.id}
                item={item}
                index={index}
                onEdit={handleOpenModal}
                onDelete={handleOpenConfirmDialog}
                onAccept={async (id) => {
                  try {
                    await acceptCertificationItem(id, bulkUpdateCertifications);
                    showSnackbar("Changes saved successfully!", "success");
                    const { clearRecentlyUpdatedItem } = useUiStore.getState();
                    clearRecentlyUpdatedItem("certifications", id);
                  } catch (error) {
                    logger.error("Failed to accept certification item:", error);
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
                    await revertCertificationItem(id, bulkUpdateCertifications);
                    showSnackbar("Changes reverted successfully!", "success");
                    const { clearRecentlyUpdatedItem } = useUiStore.getState();
                    clearRecentlyUpdatedItem("certifications", id);
                  } catch (error) {
                    logger.error("Failed to revert certification item:", error);
                    showSnackbar(
                      `Failed to revert changes: ${
                        error instanceof Error ? error.message : "Unknown error"
                      }`,
                      "error"
                    );
                  }
                }}
              />
            )
          )}
          {importSuggestions?.newItems.map(
            (item: CertificationItemType, index: number) => (
              <CertificationItemCard
                key={item.id}
                item={item}
                index={index}
                onEdit={handleOpenModal}
                onDelete={handleOpenConfirmDialog}
                suggestionType="new"
                onAccept={(id) => acceptCertificationSuggestion(id, "new")}
                onDiscard={(id) => discardCertificationSuggestion(id, "new")}
              />
            )
          )}
          {importSuggestions?.updatedItems.map(
            (item: CertificationItemType, index: number) => (
              <CertificationItemCard
                key={item.id}
                item={item}
                index={index}
                onEdit={handleOpenModal}
                onDelete={handleOpenConfirmDialog}
                suggestionType="updated"
                onAccept={(id) => acceptCertificationSuggestion(id, "updated")}
                onDiscard={(id) =>
                  discardCertificationSuggestion(id, "updated")
                }
              />
            )
          )}
        </>
      )}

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

      <Dialog
        open={isConfirmDeleteDialogOpen}
        onClose={handleCloseConfirmDialog}
        aria-labelledby="alert-dialog-title-certification"
        aria-describedby="alert-dialog-description-certification"
      >
        <DialogTitle id="alert-dialog-title-certification">
          {"Confirm Deletion"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description-certification">
            Are you sure you want to delete this certification item? This action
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

export default CertificationsSection;
