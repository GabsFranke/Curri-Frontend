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
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";

import { useProfileStore } from "@/store/profileStore";
import { SkillItem, ProfileSectionState } from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";
import {
  mapToCreateSkillDto,
  mapToUpdateSkillDto,
} from "@/types/mappers/skillMappers";

import { FormModal, EmptyState } from "@/components/features/profile/shared";
import BuildIcon from "@mui/icons-material/Build";
import AddIcon from "@mui/icons-material/Add";

import SkillItemForm from "./SkillItemForm";
import { SkillItemFormData } from "@/lib/validation/schemas/skillSchema";
import SkillItemCard from "./SkillItemCard";

interface SkillsSectionProps {
  sliceState: ProfileSectionState<SkillItem[]>;
}

const SkillsSection: React.FC<SkillsSectionProps> = ({ sliceState }) => {
  const {
    saveSkillsSuccess,
    openSkillItemModal,
    closeSkillItemModal,
    acceptSkillSuggestion,
    discardSkillSuggestion,
    acceptSkillItem,
    revertSkillItem,
  } = useProfileStore();
  const {
    workingCopy: skillItems,
    editingItemId,
    importSuggestions,
  } = sliceState;
  const isItemModalOpen = useProfileStore(
    (state) => state.skills.isItemModalOpen
  );

  const { addSkillItem, updateSkillItem, deleteSkillItem, bulkUpdateSkills } = useApiClient();

  const editingSkill = useMemo(() => {
    if (!editingItemId || !skillItems) return null;
    return skillItems.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, skillItems]);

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

  const handleOpenModal = (item?: SkillItem) => {
    openSkillItemModal(item?.id);
  };

  const handleCloseModal = () => {
    closeSkillItemModal();
  };

  const handleFormSubmit = async (formData: SkillItemFormData) => {
    setIsSubmitting(true);
    try {
      const skillItem: SkillItem = {
        ...formData,
        id: formData.id || `temp-${Date.now()}`,
        display_order: formData.display_order || 0,
        category: formData.category || null,
        proficiency: formData.proficiency || null,
      };

      if (editingSkill && editingSkill.id) {
        const dtoData = mapToUpdateSkillDto(skillItem);
        const updatedItem = await updateSkillItem(editingSkill.id, dtoData);
        const updatedList = (skillItems || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        saveSkillsSuccess(updatedList);
        showSnackbar("Skill updated successfully!", "success");
      } else {
        const dtoData = mapToCreateSkillDto(
          skillItem,
          (skillItems || []).length || 0
        );
        const newItem = await addSkillItem(dtoData);
        const newList = [...(skillItems || []), newItem];
        saveSkillsSuccess(newList);
        showSnackbar("Skill added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save skill item via API:", error);
      showSnackbar(
        `Failed to save skill: ${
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
        await deleteSkillItem(itemToDeleteId);
        const updatedList = (skillItems || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        saveSkillsSuccess(updatedList);
        showSnackbar("Skill deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete skill item via API:", {
          itemId: itemToDeleteId,
          error,
        });
        showSnackbar(
          `Failed to delete skill: ${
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

  const visibleSkillItems = useMemo(
    () =>
      (skillItems || []).filter((item) => !updatedSuggestionIds.has(item.id)),
    [skillItems, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent = visibleSkillItems.length > 0 || hasSuggestions;

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <Box sx={{ pt: 1 }}>
          <EmptyState
            title="No skills added yet"
            subtitle="Showcase your expertise by adding your skills."
            icon={BuildIcon}
            action={{
              label: "Add Skill",
              onClick: () => handleOpenModal(),
              icon: AddIcon,
            }}
          />
        </Box>
      ) : (
        <Grid container spacing={2} sx={{ pt: 1 }}>
          {visibleSkillItems.map((item, index) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={item.id}>
              <SkillItemCard
                item={item}
                index={index}
                onEdit={(item) => handleOpenModal(item)}
                onDelete={handleOpenConfirmDialog}
                onAccept={async (id) => {
                  try {
                    await acceptSkillItem(id, bulkUpdateSkills);
                    showSnackbar("Changes saved successfully!", "success");
                    const { clearRecentlyUpdatedItem } = useUiStore.getState();
                    clearRecentlyUpdatedItem("skills", id);
                  } catch (error) {
                    logger.error("Failed to accept skill item:", error);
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
                    await revertSkillItem(id, bulkUpdateSkills);
                    showSnackbar("Changes reverted successfully!", "success");
                    const { clearRecentlyUpdatedItem } = useUiStore.getState();
                    clearRecentlyUpdatedItem("skills", id);
                  } catch (error) {
                    logger.error("Failed to revert skill item:", error);
                    showSnackbar(
                      `Failed to revert changes: ${
                        error instanceof Error ? error.message : "Unknown error"
                      }`,
                      "error"
                    );
                  }
                }}
              />
            </Grid>
          ))}
          {importSuggestions?.newItems.map((item, index) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={item.id}>
              <SkillItemCard
                item={item}
                index={index}
                onEdit={(item) => handleOpenModal(item)}
                onDelete={handleOpenConfirmDialog}
                suggestionType="new"
                onAccept={(id) => acceptSkillSuggestion(id, "new")}
                onDiscard={(id) => discardSkillSuggestion(id, "new")}
              />
            </Grid>
          ))}
          {importSuggestions?.updatedItems.map((item, index) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={item.id}>
              <SkillItemCard
                item={item}
                index={index}
                onEdit={(item) => handleOpenModal(item)}
                onDelete={handleOpenConfirmDialog}
                suggestionType="updated"
                onAccept={(id) => acceptSkillSuggestion(id, "updated")}
                onDiscard={(id) => discardSkillSuggestion(id, "updated")}
              />
            </Grid>
          ))}
        </Grid>
      )}

      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={handleCloseModal}
        title={editingSkill ? "Edit Skill" : "Add Skill"}
        subtitle={
          editingSkill
            ? "Update the details of your skill."
            : "Add a new skill to your profile."
        }
        icon={BuildIcon}
        ariaTitleId="skill-item-modal-title"
        ariaDescriptionId="skill-item-modal-description"
      >
        <SkillItemForm
          initialData={editingSkill}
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
            Are you sure you want to delete this skill? This action cannot be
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
    </React.Fragment>
  );
};

export default SkillsSection;
