"use client";

import React, { useState } from "react";
import {
  Box,
  Button,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  CircularProgress,
} from "@mui/material";
import { RestartAlt as RestartIcon } from "@mui/icons-material";
import { useTutorialStore } from "@/store/tutorial/tutorialStore";

const TutorialReset = () => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isTourDialogOpen, setIsTourDialogOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { resetTutorial, startTour, currentStep } = useTutorialStore();

  const handleOpenDialog = () => {
    setIsDialogOpen(true);
    setError(null);
    setSuccess(false);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setError(null);
    setSuccess(false);
  };

  const handleOpenTourDialog = () => {
    setIsTourDialogOpen(true);
  };

  const handleCloseTourDialog = () => {
    setIsTourDialogOpen(false);
  };

  const handleRestartTour = () => {
    handleCloseTourDialog();
    // Start the onboarding tour directly
    startTour('onboarding');
  };

  const handleReset = async () => {
    setIsResetting(true);
    setError(null);
    setSuccess(false);

    try {
      // Reset tutorial state (this also saves to backend)
      resetTutorial();
      
      setSuccess(true);
      
      // Close dialog after a short delay to show success message
      setTimeout(() => {
        handleCloseDialog();
      }, 1500);
    } catch (err) {
      console.error("Failed to reset tutorial:", err);
      setError("Failed to reset tutorial. Please try again.");
    } finally {
      setIsResetting(false);
    }
  };

  const getTutorialStatus = () => {
    if (currentStep === "complete") return "Completed";
    if (currentStep === "skipped") return "Skipped";
    return "In Progress";
  };

  const isCompleteOrSkipped = currentStep === "complete" || currentStep === "skipped";

  return (
    <>
      <Box
        sx={{
          p: 2,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
        }}
      >
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              Tutorial Progress
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Status: <strong>{getTutorialStatus()}</strong>
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<RestartIcon />}
              onClick={handleOpenTourDialog}
              size="small"
            >
              Restart Tour
            </Button>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<RestartIcon />}
              onClick={handleOpenDialog}
              disabled={!isCompleteOrSkipped}
              size="small"
            >
              Reset Tutorial
            </Button>
          </Box>
        </Box>
        
        {!isCompleteOrSkipped && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Complete or skip the tutorial to enable reset
          </Alert>
        )}
      </Box>

      {/* Confirmation Dialog */}
      <Dialog
        open={isDialogOpen}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Reset Tutorial?</DialogTitle>
        <DialogContent>
          {success ? (
            <Alert severity="success" sx={{ mt: 1 }}>
              Tutorial has been reset successfully! The welcome screen will appear shortly.
            </Alert>
          ) : error ? (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          ) : (
            <>
              <Typography variant="body1" gutterBottom>
                This will reset your tutorial progress and restart the onboarding experience from the beginning.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                Your profile data, CVs, and other settings will not be affected.
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloseDialog} disabled={isResetting}>
            Cancel
          </Button>
          <Button
            onClick={handleReset}
            variant="contained"
            color="primary"
            disabled={isResetting || success}
            startIcon={isResetting ? <CircularProgress size={16} /> : <RestartIcon />}
          >
            {isResetting ? "Resetting..." : "Reset Tutorial"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Tour Restart Dialog */}
      <Dialog
        open={isTourDialogOpen}
        onClose={handleCloseTourDialog}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Restart Interactive Tour?</DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            This will start the interactive dashboard tour that highlights key features and navigation.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            The tour will guide you through the main areas of the dashboard.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloseTourDialog}>
            Cancel
          </Button>
          <Button
            onClick={handleRestartTour}
            variant="contained"
            color="primary"
            startIcon={<RestartIcon />}
          >
            Start Tour
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default TutorialReset;
