"use client";

import React, { useState } from "react";
import { useProfileStore } from "@/store/profileStore";
import { AboutMeData } from "@/store/profileSlices/types";
import { useApiClient } from "@/hooks/useApiClient";
import logger from "@/lib/logger";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Alert, { AlertColor } from "@mui/material/Alert"; // Added AlertColor
import Stack from "@mui/material/Stack";
// Chip removed if only used for highlights, Stack might be used elsewhere
import Snackbar from "@mui/material/Snackbar"; // Added Snackbar

// Icons
import EditIcon from "@mui/icons-material/Edit";
import AddIcon from "@mui/icons-material/Add";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";

import {
  EmptyState,
  FormModal,
  HighlightsManager,
} from "@/components/features/profile/shared";
import AboutMeForm from "./AboutMeForm";

const AboutMeSection = () => {
  const { updateUserProfileSection } = useApiClient(); // Use the correct API client method

  const workingCopy = useProfileStore((state) => state.aboutMe.workingCopy);
  const isLoading = useProfileStore((state) => state.aboutMe.isLoading);
  const error = useProfileStore((state) => state.aboutMe.error);
  const setAboutMeError = useProfileStore((state) => state.setAboutMeError);
  const markAboutMePersisted = useProfileStore(
    (state) => state.markAboutMePersisted
  );
  const revertAboutMe = useProfileStore((state) => state.revertAboutMe);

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

  const handleFormApply = async (data: AboutMeData) => {
    setIsSubmitting(true);
    setAboutMeError(null); // Clear previous errors from store

    try {
      // Assuming `updateAboutMe` is the method from your apiClient
      // and it takes the AboutMeData directly and returns the persisted AboutMeData.
      // If DTO mapping is needed, it should be done here.
      await updateUserProfileSection("aboutMe", data); // API call is successful if it doesn't throw
      // The data from the form (`data`) is now the persisted state.
      markAboutMePersisted(data); // Update store with the form data, set isDirty to false
      showSnackbar("About Me updated successfully!", "success");
      handleCloseModal();
    } catch (apiError: any) {
      logger.error("Failed to save About Me:", { error: apiError, data });
      const errorMessage =
        apiError.message || "An unexpected error occurred while saving.";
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
    revertAboutMe();
    handleCloseModal();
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
        <Typography color="text.secondary">Loading About Me...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ my: 2 }}>
        Error loading About Me: {error}
      </Alert>
    );
  }

  const descriptionExists =
    workingCopy?.description && workingCopy?.description.trim() !== "";

  return (
    <Box>
      {descriptionExists ? (
        <Box>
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
                Highlights:
              </Typography>
              <HighlightsManager highlights={workingCopy.highlights} viewOnly />
            </Box>
          )}
          <Button
            variant="outlined"
            startIcon={<EditIcon />}
            onClick={handleOpenModal}
            size="small"
            sx={{ mt: 1 }}
          >
            Edit About Me
          </Button>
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
            workingCopy || { description: "", highlights: [], metadata: {} }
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
