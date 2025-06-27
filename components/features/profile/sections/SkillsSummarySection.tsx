"use client";

import React, { useState } from "react";
import { useProfileStore } from "@/store/profileStore";
import {
  SkillsSummaryData,
  ProfileSectionState,
} from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import logger from "@/lib/logger";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Alert, { AlertColor } from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import SyncIcon from "@mui/icons-material/Sync";
import AddIcon from "@mui/icons-material/Add";
import SummarizeIcon from "@mui/icons-material/Summarize";

import {
  EmptyState,
  FormModal,
  HighlightsManager,
  ActionButtonGroup,
} from "@/components/features/profile/shared";
import { ActionButton } from "@/components/features/profile/shared/ActionButtonGroup";
import SkillsSummaryForm from "./SkillsSummaryForm";
import { SkillsSummaryFormData } from "@/lib/validation/schemas/skillsSummarySchema";

interface SkillsSummarySectionProps {
  sliceState: ProfileSectionState<SkillsSummaryData>;
}

const SkillsSummarySection: React.FC<SkillsSummarySectionProps> = ({
  sliceState,
}) => {
  const { updateUserProfileSection, deleteUserProfileSection } = useApiClient();

  const { workingCopy, isLoading, error } = sliceState;

  const setSkillsSummaryError = useProfileStore(
    (state) => state.setSkillsSummaryError
  );
  const saveSkillsSummarySuccess = useProfileStore(
    (state) => state.saveSkillsSummarySuccess
  );
  const discardSkillsSummaryChanges = useProfileStore(
    (state) => state.discardSkillsSummaryChanges
  );
  const clearSkillsSummary = useProfileStore(
    (state) => state.clearSkillsSummary
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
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

  const handleOpenModal = () => setIsModalOpen(true);
  const handleCloseModal = () => setIsModalOpen(false);

  const handleFormApply = async (data: SkillsSummaryFormData) => {
    setIsSubmitting(true);
    setSkillsSummaryError(null);

    try {
      await updateUserProfileSection(
        "skillsSummary",
        data as unknown as Record<string, unknown>
      );
      saveSkillsSummarySuccess(data as SkillsSummaryData);
      showSnackbar("Skills Summary updated successfully!", "success");
      handleCloseModal();
    } catch (apiError: unknown) {
      logger.error("Failed to save Skills Summary:", { error: apiError, data });
      let errorMessage = "An unexpected error occurred while saving.";
      if (apiError instanceof Error) {
        errorMessage = apiError.message;
      } else if (
        typeof apiError === "object" &&
        apiError !== null &&
        "message" in apiError &&
        typeof (apiError as { message: unknown }).message === "string"
      ) {
        errorMessage = (apiError as { message: string }).message;
      } else if (typeof apiError === "string") {
        errorMessage = apiError;
      }
      setSkillsSummaryError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormCancel = () => {
    discardSkillsSummaryChanges();
    handleCloseModal();
  };

  const handleDelete = async () => {
    try {
      await deleteUserProfileSection("skillsSummary");
      clearSkillsSummary();
      showSnackbar("Skills Summary section deleted.", "success");
    } catch (apiError: unknown) {
      logger.error("Failed to delete Skills Summary:", { error: apiError });
      let errorMessage = "An unexpected error occurred while deleting.";
      if (apiError instanceof Error) {
        errorMessage = apiError.message;
      }
      showSnackbar(errorMessage, "error");
    }
  };

  const handleSync = () => {
    // Placeholder for AI Sync
    showSnackbar("AI Sync is not yet implemented.", "info");
  };

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          my: 2,
          alignItems: "center",
          gap: 1,
        }}
      >
        <CircularProgress size={24} />
        <Typography color="text.secondary">
          Loading Skills Summary...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ my: 2 }}>
        Error loading Skills Summary: {error}
      </Alert>
    );
  }

  const descriptionExists =
    workingCopy?.description && workingCopy?.description.trim() !== "";

  const actions: ActionButton[] = [
    {
      id: "sync-skills-summary",
      label: "AI Sync",
      icon: SyncIcon,
      onClick: handleSync,
      color: "secondary",
    },
    {
      id: "edit-skills-summary",
      label: "Edit Skills Summary",
      icon: EditIcon,
      onClick: handleOpenModal,
      color: "primary",
    },
    {
      id: "delete-skills-summary",
      label: "Delete Skills Summary",
      icon: DeleteIcon,
      onClick: handleDelete,
      color: "error",
    },
  ];

  return (
    <Box>
      {descriptionExists ? (
        <Box
          className="action-buttons-container"
          sx={{
            p: 2.5,
            position: "relative",
            "&:hover .action-buttons": {
              opacity: 1,
            },
          }}
        >
          <Typography
            variant="body1"
            style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            sx={{
              mb:
                workingCopy?.highlights && workingCopy.highlights.length > 0
                  ? 1.5
                  : 2,
            }}
          >
            {workingCopy?.description}
          </Typography>
          {workingCopy?.highlights && workingCopy.highlights.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography
                variant="subtitle2"
                gutterBottom
                sx={{ fontWeight: "bold" }}
              >
                Key Skills/Highlights:
              </Typography>
              <HighlightsManager highlights={workingCopy.highlights} viewOnly />
            </Box>
          )}
          <ActionButtonGroup
            actions={actions}
            sx={{
              position: "absolute",
              top: 30,
              right: 30,
              opacity: 0,
              transition: "opacity 0.2s ease-in-out",
            }}
          />
        </Box>
      ) : (
        <EmptyState
          title="No Skills Summary yet"
          subtitle="Provide a brief overview of your core competencies."
          icon={SummarizeIcon} // Changed icon
          action={{
            label: "Add Skills Summary",
            onClick: handleOpenModal,
            icon: AddIcon,
          }}
        />
      )}

      <FormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Edit Skills Summary"
        subtitle="Highlight your key skills and areas of expertise."
        icon={SummarizeIcon}
        ariaTitleId="skills-summary-modal-title"
        ariaDescriptionId="skills-summary-modal-description"
      >
        <SkillsSummaryForm
          initialData={
            workingCopy || { description: "", highlights: [], metadata: {} }
          }
          onApply={handleFormApply}
          onCancel={handleFormCancel}
          isLoading={isSubmitting}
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
    </Box>
  );
};

export default SkillsSummarySection;
