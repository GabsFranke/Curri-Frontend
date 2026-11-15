"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Typography, Alert } from "@mui/material";
import { RestartAlt as RestartIcon } from "@mui/icons-material";
import { useTutorialStore } from "@/store/tutorial/tutorialStore";
import { SettingRow } from "@/components/ui/SettingsSection";
import InlineConfirm from "@/components/ui/InlineConfirm";

/** Which confirmation is open under the row. */
type Confirming = "tour" | "reset" | null;

const TutorialReset = () => {
  const t = useTranslations("app.settings.tutorial");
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
      setError(t("resetFailed"));
    } finally {
      setIsResetting(false);
    }
  };

  const getTutorialStatus = () => {
    if (currentStep === "complete") return t("status.completed");
    if (currentStep === "skipped") return t("status.skipped");
    return t("status.inProgress");
  };

  return (
    <SettingRow
      title={t("progress")}
      description={t.rich("statusLine", { status: getTutorialStatus(), strong: (chunks) => <strong>{chunks}</strong> })}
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
            {t("restartTour")}
          </Button>
          <Button
            ref={resetButtonRef}
            variant="outlined"
            startIcon={<RestartIcon />}
            onClick={() => open("reset")}
            size="small"
            aria-expanded={confirming === "reset"}
          >
            {t("reset")}
          </Button>
        </>
      }
    >
      {confirming === "tour" && (
        <InlineConfirm
          label={t("restartTitle")}
          onClose={close}
          returnFocusRef={tourButtonRef}
          actions={
            <>
              <Button onClick={handleRestartTour} variant="outlined" size="small" startIcon={<RestartIcon />}>
                {t("startTour")}
              </Button>
              <Button onClick={close} size="small">
                {t("cancel")}
              </Button>
            </>
          }
        >
          <Typography variant="body2">
            {t("restartBody")}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("restartHint")}
          </Typography>
        </InlineConfirm>
      )}

      {confirming === "reset" && (
        <InlineConfirm
          label={t("resetTitle")}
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
                {isResetting ? t("resetting") : t("reset")}
              </Button>
              <Button onClick={close} size="small" disabled={isResetting}>
                {t("cancel")}
              </Button>
            </>
          }
        >
          {success ? (
            <Alert severity="success">
              {t("resetSuccess")}
            </Alert>
          ) : error ? (
            <Alert severity="error">{error}</Alert>
          ) : (
            <>
              <Typography variant="body2">
                {t("resetBody")}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("resetHint")}
              </Typography>
            </>
          )}
        </InlineConfirm>
      )}
    </SettingRow>
  );
};

export default TutorialReset;
