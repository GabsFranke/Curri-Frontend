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
import { useTheme } from "@mui/material/styles"; // Added for theme

import { useProfileStore } from "@/store/profileStore";
import { ProjectItem, ProfileSectionState } from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import { useAcceptDiscardActions } from "@/hooks/useAcceptDiscardActions";
import logger from "@/lib/logger";
import {
  mapProjectItemToCreateDto,
  mapProjectItemToUpdateDto,
} from "@/types/mappers/projectMappers";

import { FormModal, EmptyState } from "@/components/dashboard/profile/shared";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import AddIcon from "@mui/icons-material/Add";

import ProjectItemForm from "./ProjectItemForm";
import { ProjectItemFormData } from "@/lib/validation/schemas/projectSchema";
import ProjectItemCard from "./ProjectItemCard";

interface ProjectsSectionProps {
  sliceState: ProfileSectionState<ProjectItem[]>;
}

const ProjectsSection: React.FC<ProjectsSectionProps> = ({ sliceState }) => {
  const theme = useTheme(); // Added theme hook

  const {
    saveProjectsSuccess,
    openProjectItemModal,
    closeProjectItemModal,
    acceptProjectSuggestion,
    discardProjectSuggestion,
    acceptProjectItem,
    revertProjectItem,
  } = useProfileStore();

  const {
    workingCopy: projectItems,
    isItemModalOpen,
    editingItemId,
    importSuggestions,
  } = sliceState;

  const {
    addProjectItem,
    updateProjectItem,
    deleteProjectItem,
    bulkUpdateProjects,
  } = useApiClient();

  // Use the custom hook for accept/discard actions
  const { handleAccept, handleDiscard } = useAcceptDiscardActions({
    sectionKey: "projects",
    onSuccess: (message) => showSnackbar(message, "success"),
    onError: (message) => showSnackbar(message, "error"),
  });

  const editingProject = useMemo(() => {
    if (!editingItemId || !projectItems) return null;
    return projectItems.find((item) => item.id === editingItemId) || null;
  }, [editingItemId, projectItems]);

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

  const handleOpenModal = (item?: ProjectItem) => {
    openProjectItemModal(item?.id);
  };

  const handleCloseModal = () => {
    closeProjectItemModal();
  };

  const handleFormSubmit = async (formData: ProjectItemFormData) => {
    setIsSubmitting(true);

    try {
      const projectItem: ProjectItem = {
        id: formData.id || `temp-${Date.now()}`,
        project_name: formData.project_name,
        role: formData.role || "",
        project_url: formData.project_url || "",
        description: formData.description || "",
        highlights: formData.highlights || [],
        metadata: formData.metadata || null,
        display_order: formData.display_order || 0,
      };

      if (editingProject && editingProject.id) {
        const dtoData = mapProjectItemToUpdateDto(
          editingProject.id,
          projectItem
        );
        const updatedItem = await updateProjectItem(editingProject.id, dtoData);
        const updatedList = (projectItems || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item
        );
        saveProjectsSuccess(updatedList);
        showSnackbar("Project item updated successfully!", "success");
      } else {
        const dtoData = mapProjectItemToCreateDto(
          projectItem,
          (projectItems || []).length || 0
        );
        const newItem = await addProjectItem(dtoData);
        const newList = [...(projectItems || []), newItem];
        saveProjectsSuccess(newList);
        showSnackbar("Project item added successfully!", "success");
      }
      handleCloseModal();
    } catch (error) {
      logger.error("Failed to save project item via API:", error);
      showSnackbar(
        `Failed to save project item: ${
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
        await deleteProjectItem(itemToDeleteId);
        const updatedList = (projectItems || []).filter(
          (item) => item.id !== itemToDeleteId
        );
        saveProjectsSuccess(updatedList);
        showSnackbar("Project item deleted successfully!", "success");
      } catch (error) {
        logger.error("Failed to delete project item via API:", {
          itemId: itemToDeleteId,
          error,
        });
        showSnackbar(
          `Failed to delete project item: ${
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

  const visibleProjectItems = useMemo(
    () =>
      (projectItems || []).filter((item) => !updatedSuggestionIds.has(item.id)),
    [projectItems, updatedSuggestionIds]
  );

  const hasSuggestions =
    (importSuggestions?.newItems?.length ?? 0) > 0 ||
    (importSuggestions?.updatedItems?.length ?? 0) > 0;

  const hasVisibleContent = visibleProjectItems.length > 0 || hasSuggestions;

  return (
    <React.Fragment>
      {!hasVisibleContent && !isItemModalOpen ? (
        <EmptyState
          icon={AccountTreeIcon}
          title="No projects added yet"
          subtitle="Showcase your work by adding your projects."
          action={{
            label: "Add Project",
            onClick: () => handleOpenModal(),
            icon: AddIcon,
          }}
        />
      ) : (
        <>
          {visibleProjectItems.map((item, index) => (
            <ProjectItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              onAccept={(id) =>
                handleAccept(id, acceptProjectItem, bulkUpdateProjects)
              }
              onDiscard={(id) =>
                handleDiscard(id, revertProjectItem, bulkUpdateProjects)
              }
            />
          ))}
          {importSuggestions?.newItems.map((item, index) => (
            <ProjectItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              suggestionType="new"
              onAccept={(id) => acceptProjectSuggestion(id, "new")}
              onDiscard={(id) => discardProjectSuggestion(id, "new")}
            />
          ))}
          {importSuggestions?.updatedItems.map((item, index) => (
            <ProjectItemCard
              key={item.id}
              item={item}
              index={index}
              onEdit={handleOpenModal}
              onDelete={handleOpenConfirmDialog}
              suggestionType="updated"
              onAccept={(id) => acceptProjectSuggestion(id, "updated")}
              onDiscard={(id) => discardProjectSuggestion(id, "updated")}
            />
          ))}
        </>
      )}
      <FormModal
        isOpen={isItemModalOpen || false}
        onClose={handleCloseModal}
        title={editingProject ? "Edit Project" : "Add New Project"}
        subtitle={
          editingProject
            ? "Update the details of your project."
            : "Showcase a project you've worked on."
        }
        icon={AccountTreeIcon}
        ariaTitleId="project-item-modal-title"
        ariaDescriptionId="project-item-modal-description"
      >
        <ProjectItemForm
          initialData={editingProject}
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
        PaperProps={{
          sx: {
            backgroundColor: "background.paper",
          },
        }}
      >
        <DialogTitle id="alert-dialog-title" color="text.primary">
          Confirm Deletion
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            id="alert-dialog-description"
            color="text.secondary"
          >
            Are you sure you want to delete this project item? This action
            cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseConfirmDialog} color="secondary">
            Cancel
          </Button>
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
          sx={{
            width: "100%",
            borderRadius: theme.shape.borderRadius,
          }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </React.Fragment>
  );
};

export default ProjectsSection;
