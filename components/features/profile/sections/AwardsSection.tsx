import React, { useState, useMemo } from "react";
import { AwardItem, ProfileSectionState } from "@/store/profileSlices/types";
import {
  CreateAwardDto,
  UpdateAwardDto,
} from "@/lib/validation/schemas/awardSchema";
import { useProfileStore } from "@/store/profileStore";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";

import {
  Box,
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
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import AddIcon from "@mui/icons-material/Add";

import AwardItemCard from "./AwardItemCard";
import AwardItemForm from "./AwardItemForm";
import { AwardItemFormData } from "@/lib/validation/schemas/awardSchema";
import { FormModal, EmptyState } from "@/components/features/profile/shared";

interface AwardsSectionProps {
  sliceState: ProfileSectionState<AwardItem[]>;
}

const AwardsSection: React.FC<AwardsSectionProps> = ({ sliceState }) => {
  const {
    saveAwardsSuccess,
    openAwardItemModal,
    closeAwardItemModal,
    acceptAwardSuggestion,
    discardAwardSuggestion,
    acceptAwardItem,
    revertAwardItem,
  } = useProfileStore();
  const {
    workingCopy: awardItems,
    isItemModalOpen,
    editingItemId,
    importSuggestions,
  } = sliceState;

  const {
    addAwardItem,
    updateAwardItem,
    deleteAwardItem,
    bulkUpdateAwards,
  } = useApiClient();

  const editingAward = useMemo(() => {
    if (!editingItemId || !awardItems) return null;
    return awardItems.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, awardItems]);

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

  const handleOpenModal = (item?: AwardItem) => {
    openAwardItemModal(item?.id);
  };

  const handleCloseModal = () => {
    closeAwardItemModal();
  };

  const handleFormSubmit = async (formData: AwardItemFormData) => {
    setIsSubmitting(true);
    try {
      const awardItem: AwardItem = {
        ...formData,
        id: formData.id || `temp-${Date.now()}`,
        display_order: formData.display_order || 0,
      };

      if (editingAward && editingAward.id) {
        const updatedItem = await updateAwardItem(
          editingAward.id,
          awardItem as UpdateAwardDto
        );
        const updatedList = (awardItems || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        saveAwardsSuccess(updatedList);
        showSnackbar("Award updated successfully!", "success");
      } else {
        const newItem = await addAwardItem(awardItem as CreateAwardDto);
        const newList = [...(awardItems || []), newItem];
        saveAwardsSuccess(newList);
        showSnackbar("Award added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save award item via API:", error);
      showSnackbar(
        `Failed to save award: ${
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
        await deleteAwardItem(itemToDeleteId);
        const updatedList = (awardItems || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        saveAwardsSuccess(updatedList);
        showSnackbar("Award deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete award item via API:", {
          itemId: itemToDeleteId,
          error,
        });
        showSnackbar(
          `Failed to delete award: ${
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

  const visibleAwardItems = useMemo(
    () =>
      (awardItems || []).filter((item) => !updatedSuggestionIds.has(item.id)),
    [awardItems, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent = visibleAwardItems.length > 0 || hasSuggestions;

  return (
    <>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 0 }}>
        {!hasVisibleContent && !isItemModalOpen ? (
          <EmptyState
            icon={EmojiEventsIcon}
            title="No awards added yet"
            subtitle="Showcase your achievements by adding your awards and honors."
            action={{
              label: "Add Award",
              onClick: () => handleOpenModal(),
              icon: AddIcon,
            }}
          />
        ) : (
          <>
            {visibleAwardItems.map((award, index) => (
              <AwardItemCard
                key={award.id}
                item={award}
                index={index}
                onEdit={(item) => handleOpenModal(item)}
                onDelete={() => handleOpenConfirmDialog(award.id)}
                onAccept={async (id) => {
                  try {
                    await acceptAwardItem(id, bulkUpdateAwards);
                    showSnackbar("Changes saved successfully!", "success");
                    const { clearRecentlyUpdatedItem } = useUiStore.getState();
                    clearRecentlyUpdatedItem("awards", id);
                  } catch (error) {
                    logger.error("Failed to accept award item:", error);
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
                    await revertAwardItem(id, bulkUpdateAwards);
                    showSnackbar("Changes reverted successfully!", "success");
                    const { clearRecentlyUpdatedItem } = useUiStore.getState();
                    clearRecentlyUpdatedItem("awards", id);
                  } catch (error) {
                    logger.error("Failed to revert award item:", error);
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
            {importSuggestions?.newItems.map((award, index) => (
              <AwardItemCard
                key={award.id}
                item={award}
                index={index}
                onEdit={(item) => handleOpenModal(item)}
                onDelete={() => handleOpenConfirmDialog(award.id)}
                suggestionType="new"
                onAccept={(id) => acceptAwardSuggestion(id, "new")}
                onDiscard={(id) => discardAwardSuggestion(id, "new")}
              />
            ))}
            {importSuggestions?.updatedItems.map((award, index) => (
              <AwardItemCard
                key={award.id}
                item={award}
                index={index}
                onEdit={(item) => handleOpenModal(item)}
                onDelete={() => handleOpenConfirmDialog(award.id)}
                suggestionType="updated"
                onAccept={(id) => acceptAwardSuggestion(id, "updated")}
                onDiscard={(id) => discardAwardSuggestion(id, "updated")}
              />
            ))}
          </>
        )}
      </Box>

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={handleCloseModal}
        title={editingAward ? "Edit Award" : "Add New Award"}
      >
        <AwardItemForm
          initialData={editingAward}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseModal}
          isEditMode={!!editingAward}
          isSubmitting={isSubmitting}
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
            Are you sure you want to delete this award? This action cannot be
            undone.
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
    </>
  );
};

export default AwardsSection;
