"use client";

import React, { useState } from "react";
import { useProfileStore } from "@/store/profileStore";
import { AboutMeData, ProfileSectionState } from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";
import { useAcceptDiscardActions } from "@/hooks/useAcceptDiscardActions";
import logger from "@/lib/logger";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Alert, { AlertColor } from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import SyncIcon from "@mui/icons-material/Sync";
import AddIcon from "@mui/icons-material/Add";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";

import {
  EmptyState,
  FormModal,
  HighlightsManager,
  ActionButtonGroup,
} from "@/components/features/profile/shared";
import { ActionButton } from "@/components/features/profile/shared/ActionButtonGroup";
import AboutMeForm from "./AboutMeForm";
import { AboutMeFormData } from "@/lib/validation/schemas/aboutMeSchema";

interface AboutMeSectionProps {
  sliceState: ProfileSectionState<AboutMeData>;
}

const AboutMeSection: React.FC<AboutMeSectionProps> = ({ sliceState }) => {
  const theme = useTheme();
  const { updateUserProfileSection, deleteUserProfileSection } = useApiClient(); // Use the correct API client method

  // Check if the about me section has been recently updated (must be at top level)
  const hasRecentUpdates = useRecentlyUpdated("aboutMe");

  // Data now comes from props
  const { workingCopy, isLoading, error } = sliceState;

  // Actions are still selected from the store
  const setAboutMeError = useProfileStore((state) => state.setAboutMeError);
  const saveAboutMeSuccess = useProfileStore(
    (state) => state.saveAboutMeSuccess
  );
  const discardAboutMeChanges = useProfileStore(
    (state) => state.discardAboutMeChanges
  );
  const clearAboutMe = useProfileStore((state) => state.clearAboutMe);

  // UI store hooks for recently updated tracking

  // Use the custom hook for accept/discard actions (section-level)
  const { handleAccept, handleDiscard } = useAcceptDiscardActions({
    sectionKey: "aboutMe",
    onSuccess: (message) => showSnackbar(message, "success"),
    onError: (message) => showSnackbar(message, "error"),
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false); // For modal-specific loading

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

  const handleOpenModal = () => setIsModalOpen(true);
  const handleCloseModal = () => setIsModalOpen(false);

  const handleFormApply = async (data: AboutMeFormData) => {
    setIsSubmitting(true);
    setAboutMeError(null); // Clear previous errors from store

    try {
      // Assuming `updateAboutMe` is the method from your apiClient
      // and it takes the AboutMeData directly and returns the persisted AboutMeData.
      // If DTO mapping is needed, it should be done here.
      await updateUserProfileSection(
        "aboutMe",
        data as unknown as Record<string, unknown>
      ); // API call is successful if it doesn't throw
      // The data from the form (`data`) is now the persisted state.
      saveAboutMeSuccess(data as AboutMeData); // Update store with the form data, set isDirty to false
      showSnackbar("About Me updated successfully!", "success");
      handleCloseModal();
    } catch (apiError: unknown) {
      logger.error("Failed to save About Me:", { error: apiError, data });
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
      setAboutMeError(errorMessage); // Set error in store for section display
      showSnackbar(errorMessage, "error"); // Show error in snackbar
      // Modal will close, error will be visible in section and snackbar.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormCancel = () => {
    // Revert changes made *within the modal session* if the form didn't update the store on every change.
    // If AboutMeForm updates store on every keystroke, then revertAboutMe will revert to last persisted state.
    discardAboutMeChanges();
    handleCloseModal();
  };

  const handleDelete = async () => {
    try {
      await deleteUserProfileSection("aboutMe");
      clearAboutMe();
      showSnackbar("About Me section deleted.", "success");
    } catch (apiError: unknown) {
      logger.error("Failed to delete About Me:", { error: apiError });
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

  // Import the new accept/revert functions from the store
  const acceptAboutMe = useProfileStore((state) => state.acceptAboutMe);
  const revertAboutMe = useProfileStore((state) => state.revertAboutMe);

  // Suggestion actions handlers
  const handleAcceptChanges = () => handleAccept("", acceptAboutMe);
  const handleDiscardChanges = () => handleDiscard("", revertAboutMe);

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
        <Typography color="text.secondary">Loading About Me...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert
        severity="error"
        sx={{
          my: 2,
          borderRadius: theme.shape.borderRadius,
          backgroundColor: "background.paper",
        }}
      >
        Error loading About Me: {error}
      </Alert>
    );
  }

  const hasContent =
    workingCopy &&
    (workingCopy.description ||
      workingCopy.name ||
      workingCopy.lastName ||
      workingCopy.location ||
      workingCopy.email ||
      workingCopy.phone ||
      (workingCopy.links && workingCopy.links.length > 0) ||
      (workingCopy.highlights && workingCopy.highlights.length > 0));

  const contactParts = [workingCopy?.email, workingCopy?.phone].filter(Boolean);
  const contactDisplay = contactParts.join(" | ");

  const actions: ActionButton[] = hasRecentUpdates
    ? [
        // Suggestion actions for recently updated items
        {
          id: "accept-about-me-changes",
          label: "Keep Changes",
          icon: CheckIcon,
          onClick: handleAcceptChanges,
          color: "success",
        },
        {
          id: "discard-about-me-changes",
          label: "Revert Changes",
          icon: CloseIcon,
          onClick: handleDiscardChanges,
          color: "warning",
        },
      ]
    : [
        // Normal actions
        {
          id: "sync-about-me",
          label: "AI Sync",
          icon: SyncIcon,
          onClick: handleSync,
          color: "secondary",
        },
        {
          id: "edit-about-me",
          label: "Edit About Me",
          icon: EditIcon,
          onClick: handleOpenModal,
          color: "primary",
        },
        {
          id: "delete-about-me",
          label: "Delete About Me",
          icon: DeleteIcon,
          onClick: handleDelete,
          color: "error",
        },
      ];

  return (
    <Box>
      {hasContent ? (
        <Box
          className="action-buttons-container"
          sx={{
            position: "relative",
            p: 2.5,
            "&:hover .action-buttons": {
              opacity: 1,
            },
            ...stylePatterns.card(theme),
            transition: "all 0.3s ease-in-out",
            "&:hover": {
              ...stylePatterns.card(theme)["&:hover"],
            },
          }}
        >
          <Box sx={{ mb: 2 }}>
            {(workingCopy?.name || workingCopy?.lastName) && (
              <Typography
                variant="h6"
                component="h3"
                sx={{ fontWeight: 600, color: "text.primary" }}
              >
                {workingCopy?.name} {workingCopy?.lastName}
              </Typography>
            )}
            {workingCopy?.location && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {workingCopy.location}
              </Typography>
            )}
            {contactDisplay && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {contactDisplay}
              </Typography>
            )}
          </Box>

          {workingCopy?.description && (
            <Typography
              variant="body1"
              style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
              sx={{
                my: 2,
                color: "text.primary",
              }}
            >
              {workingCopy.description}
            </Typography>
          )}

          {workingCopy?.links && workingCopy.links.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography
                variant="subtitle1"
                gutterBottom
                sx={{ fontWeight: "bold", color: "text.primary" }}
              >
                Links
              </Typography>
              {workingCopy.links.map((link) => (
                <Typography key={link.key} variant="body2" color="text.primary">
                  <a
                    href={link.value}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: theme.palette.primary.main }}
                  >
                    {link.key}
                  </a>
                </Typography>
              ))}
            </Box>
          )}

          {workingCopy?.highlights && workingCopy.highlights.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography
                variant="subtitle1"
                gutterBottom
                sx={{ fontWeight: "bold", color: "text.primary" }}
              >
                Highlights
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
          title="No 'About Me' information yet"
          subtitle="Share a bit about yourself with the community."
          icon={PersonOutlineIcon}
          action={{
            label: "Add 'About Me'",
            onClick: handleOpenModal,
            icon: AddIcon,
          }}
        />
      )}

      <FormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Edit About Me"
        subtitle="Share your story and key highlights with the community."
        icon={PersonOutlineIcon}
        ariaTitleId="about-me-modal-title"
        ariaDescriptionId="about-me-modal-description"
      >
        <AboutMeForm
          initialData={
            workingCopy || {
              name: "",
              lastName: "",
              location: "",
              email: "",
              phone: "",
              description: "",
              highlights: [],
              links: [],
              metadata: {},
            }
          }
          onApply={handleFormApply}
          onCancel={handleFormCancel}
          isLoading={isSubmitting} // Pass submitting state to the form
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

export default AboutMeSection;
