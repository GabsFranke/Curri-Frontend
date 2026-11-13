"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button, Typography, Alert } from "@mui/material";
import { RestartAlt as RestartIcon } from "@mui/icons-material";
import { useTutorialStore } from "@/store/tutorial/tutorialStore";
import { SettingRow } from "@/components/ui/SettingsSection";
import InlineConfirm from "@/components/ui/InlineConfirm";

/** Which confirmation is open under the row. */
type Confirming = "tour" | "reset" | null;

const TutorialReset = () => {
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tourButtonRef = useRef<HTMLButtonElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);

  const { resetTutorial, startTour, currentStep } = useTutorialStore();

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    []
  );

  const open = (which: Exclude<Confirming, null>) => {
    // A reset's pending close would otherwise close the confirmation opened now.
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setConfirming(which);
    setError(null);
    setSuccess(false);
  };

  const close = () => {
    setConfirming(null);
    setError(null);
    setSuccess(false);
  };

  const handleRestartTour = () => {
    close();
    // Start the onboarding tour directly
    startTour("onboarding");
  };

  const handleReset = async () => {
    setIsResetting(true);
    setError(null);
    setSuccess(false);

    try {
      // Reset tutorial state (this also saves to backend)
      if (!(await resetTutorial())) throw new Error("The reset was not saved.");

      setSuccess(true);

      // Close the confirmation after a short delay to show the success message
      closeTimer.current = setTimeout(close, 1500);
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
    return "In progress";
  };

  return (
    <SettingRow
      title="Tutorial progress"
      description={
        <>
          Status: <strong>{getTutorialStatus()}</strong>
        </>
      }
      control={
        <>
          <Button
            ref={tourButtonRef}
            variant="outlined"
            startIcon={<RestartIcon />}
            onClick={() => open("tour")}
            size="small"
            aria-expanded={confirming === "tour"}
          >
            Restart tour
          </Button>
          <Button
            ref={resetButtonRef}
            variant="outlined"
            startIcon={<RestartIcon />}
            onClick={() => open("reset")}
            size="small"
            aria-expanded={confirming === "reset"}
          >
            Reset tutorial
          </Button>
        </>
      }
    >
      {confirming === "tour" && (
        <InlineConfirm
          label="Restart interactive tour?"
          onClose={close}
          returnFocusRef={tourButtonRef}
          actions={
            <>
              <Button onClick={handleRestartTour} variant="outlined" size="small" startIcon={<RestartIcon />}>
                Start tour
              </Button>
              <Button onClick={close} size="small">
                Cancel
              </Button>
            </>
          }
        >
          <Typography variant="body2">
            This will start the interactive dashboard tour that highlights key features and navigation.
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            The tour will guide you through the main areas of the dashboard.
          </Typography>
        </InlineConfirm>
      )}

      {confirming === "reset" && (
        <InlineConfirm
          label="Reset tutorial?"
          onClose={() => !isResetting && close()}
          returnFocusRef={resetButtonRef}
          actions={
            <>
              <Button
                onClick={handleReset}
                variant="outlined"
                size="small"
                disabled={isResetting || success}
                startIcon={<RestartIcon />}
              >
                {isResetting ? "Resetting..." : "Reset tutorial"}
              </Button>
              <Button onClick={close} size="small" disabled={isResetting}>
                Cancel
              </Button>
            </>
          }
        >
          {success ? (
            <Alert severity="success">
              Tutorial has been reset successfully! The welcome screen will appear shortly.
            </Alert>
          ) : error ? (
            <Alert severity="error">{error}</Alert>
          ) : (
            <>
              <Typography variant="body2">
                This will reset your tutorial progress and restart the onboarding experience from the beginning.
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Your profile data, CVs, and other settings will not be affected.
              </Typography>
            </>
          )}
        </InlineConfirm>
      )}
    </SettingRow>
  );
};

export default TutorialReset;
