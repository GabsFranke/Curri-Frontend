"use client";

import React, { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Snackbar from "@mui/material/Snackbar";
import Alert, { AlertColor } from "@mui/material/Alert";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import ArticleIcon from "@mui/icons-material/Article";

import {
  ProfileSectionState,
  PublicationItem,
} from "@/store/profileSlices/types";
import { useProfileStore } from "@/store/profileStore";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";

import EmptyState from "@/components/features/profile/shared/EmptyState";
import FormModal from "@/components/features/profile/shared/FormModal";
import PublicationItemCard from "./PublicationItemCard";
import PublicationItemForm from "./PublicationItemForm";
import { PublicationItemFormData } from "@/lib/validation/schemas/publicationSchema";
import {
  toCreatePublicationItemDto,
  toUpdatePublicationItemDto,
  fromPublicationApiDto,
} from "@/types/mappers/publicationMappers";

interface PublicationsSectionProps {
  sliceState: ProfileSectionState<PublicationItem[]>;
}

const PublicationsSection: React.FC<PublicationsSectionProps> = ({
  sliceState,
}) => {
  const {
    savePublicationsSuccess,
    openPublicationItemModal,
    closePublicationItemModal,
    acceptPublicationSuggestion,
    discardPublicationSuggestion,
    acceptPublicationItem,
    revertPublicationItem,
  } = useProfileStore();

  const {
    addPublicationItem,
    updatePublicationItem,
    deletePublicationItem,
    bulkUpdatePublications,
  } = useApiClient();

  const {
    workingCopy: publicationItems,
    isItemModalOpen,
    editingItemId,
    isLoading: sectionIsLoading,
    error: sliceError,
    importSuggestions,
  } = sliceState;

  const editingItem = useMemo(() => {
    if (!editingItemId || !publicationItems) return null;
    return publicationItems.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, publicationItems]);

  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] =
    useState(false);
  const [itemToDeleteId, setItemToDeleteId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] =
    useState<AlertColor>("success");

  const displaySnackbar = (message: string, severity: AlertColor) => {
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

  const handleFormSubmit = async (formData: PublicationItemFormData) => {
    setIsSubmitting(true);
    try {
      const publicationItem: PublicationItem = {
        ...formData,
        id: formData.id || `temp-${Date.now()}`,
        display_order: formData.display_order || 0,
        description: formData.description || "",
        publisher: formData.publisher || "",
        url: formData.url || "",
        publication_date: formData.publication_date || null,
        highlights: formData.highlights || [],
        metadata: formData.metadata || null,
      };

      if (editingItem && editingItem.id) {
        const dto = toUpdatePublicationItemDto(editingItem.id, publicationItem);
        const updatedItemFromApi = await updatePublicationItem(
          editingItem.id,
          dto
        ); // Use specific function
        const updatedList = (publicationItems || []).map((item) =>
          item.id === updatedItemFromApi.id
            ? fromPublicationApiDto(updatedItemFromApi)
            : item
        );
        savePublicationsSuccess(updatedList);
        displaySnackbar("Publication updated successfully!", "success");
      } else {
        const dto = toCreatePublicationItemDto(publicationItem);
        const newItemFromApi = await addPublicationItem(dto); // Use specific function
        const newList = [
          ...(publicationItems || []),
          fromPublicationApiDto(newItemFromApi),
        ];
        savePublicationsSuccess(newList);
        displaySnackbar("Publication added successfully!", "success");
      }
      closePublicationItemModal();
    } catch (error) {
      logger.error("Failed to save publication item:", { error, formData });
      const message = error instanceof Error ? error.message : "Unknown error";
      displaySnackbar(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenConfirmDeleteDialog = (id: string) => {
    setItemToDeleteId(id);
    setIsConfirmDeleteDialogOpen(true);
  };

  const handleCloseConfirmDeleteDialog = () => {
    setIsConfirmDeleteDialogOpen(false);
    setItemToDeleteId(null);
  };

  const handleConfirmDelete = async () => {
    if (itemToDeleteId) {
      setIsSubmitting(true);
      try {
        await deletePublicationItem(itemToDeleteId); // Use specific function
        const updatedList = (publicationItems || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        savePublicationsSuccess(updatedList);
        displaySnackbar("Publication deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete publication:", {
          itemId: itemToDeleteId,
          error,
        });
        const message =
          error instanceof Error ? error.message : "Unknown error";
        displaySnackbar(message, "error");
      } finally {
        setIsSubmitting(false);
      }
    }
    handleCloseConfirmDeleteDialog();
  };

  const updatedSuggestionIds = useMemo(
    () => new Set(importSuggestions?.updatedItems.map((item) => item.id) || []),
    [importSuggestions]
  );

  const visiblePublicationItems = useMemo(
    () =>
      (publicationItems || []).filter(
        (item) => !updatedSuggestionIds.has(item.id)
      ),
    [publicationItems, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent =
    visiblePublicationItems.length > 0 || hasSuggestions;

  if (sectionIsLoading && !hasVisibleContent && !isItemModalOpen) {
    return (
      <Box sx={{ textAlign: "center", p: 2 }}>
        <Typography>Loading publications...</Typography>
      </Box>
    );
  }

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <EmptyState
          icon={ArticleIcon}
          title="No publications added yet"
          subtitle="Showcase your written work by adding your publications."
          action={{
            label: "Add Publication",
            onClick: () => openPublicationItemModal(),
            icon: AddCircleOutlineIcon,
          }}
        />
      ) : (
        <>
          {visiblePublicationItems.map((item, index) => (
            <PublicationItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={(item) => openPublicationItemModal(item.id)}
              onDelete={() => handleOpenConfirmDeleteDialog(item.id)}
              onAccept={async (id) => {
                try {
                  await acceptPublicationItem(id, bulkUpdatePublications);
                  displaySnackbar("Changes saved successfully!", "success");
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("publications", id);
                } catch (error) {
                  logger.error("Failed to accept publication item:", error);
                  displaySnackbar(
                    `Failed to save changes: ${
                      error instanceof Error ? error.message : "Unknown error"
                    }`,
                    "error"
                  );
                }
              }}
              onDiscard={async (id) => {
                try {
                  await revertPublicationItem(id, bulkUpdatePublications);
                  displaySnackbar("Changes reverted successfully!", "success");
                  const { clearRecentlyUpdatedItem } = useUiStore.getState();
                  clearRecentlyUpdatedItem("publications", id);
                } catch (error) {
                  logger.error("Failed to revert publication item:", error);
                  displaySnackbar(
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
            <PublicationItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={(item) => openPublicationItemModal(item.id)}
              onDelete={() => handleOpenConfirmDeleteDialog(item.id)}
              suggestionType="new"
              onAccept={(id) => acceptPublicationSuggestion(id, "new")}
              onDiscard={(id) => discardPublicationSuggestion(id, "new")}
            />
          ))}
          {importSuggestions?.updatedItems.map((item, index) => (
            <PublicationItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={(item) => openPublicationItemModal(item.id)}
              onDelete={() => handleOpenConfirmDeleteDialog(item.id)}
              suggestionType="updated"
              onAccept={(id) => acceptPublicationSuggestion(id, "updated")}
              onDiscard={(id) => discardPublicationSuggestion(id, "updated")}
            />
          ))}
        </>
      )}

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={closePublicationItemModal}
        title={editingItem ? "Edit Publication" : "Add New Publication"}
        subtitle={
          editingItem
            ? "Update the details of your publication."
            : "Add a new publication to your profile (e.g., article, book, paper)."
        }
        icon={ArticleIcon}
        ariaTitleId="publication-item-modal-title"
        ariaDescriptionId="publication-item-modal-description"
      >
        <PublicationItemForm
          initialData={editingItem}
          onSubmit={handleFormSubmit}
          onCancel={closePublicationItemModal}
          isSubmitting={isSubmitting}
        />
      </FormModal>

      <Dialog
        open={isConfirmDeleteDialogOpen}
        onClose={handleCloseConfirmDeleteDialog}
        aria-labelledby="confirm-delete-publication-dialog-title"
        aria-describedby="confirm-delete-publication-dialog-description"
      >
        <DialogTitle id="confirm-delete-publication-dialog-title">
          Confirm Deletion
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-delete-publication-dialog-description">
            Are you sure you want to delete this publication? This action cannot
            be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={handleCloseConfirmDeleteDialog}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmDelete}
            color="error"
            autoFocus
            disabled={isSubmitting}
          >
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
      {sliceError && !snackbarOpen && (
        <Alert severity="error" sx={{ mt: 2 }}>
          A section-level error occurred:{" "}
          {typeof sliceError === "string"
            ? sliceError
            : JSON.stringify(sliceError)}
        </Alert>
      )}
    </React.Fragment>
  );
};

export default PublicationsSection;
