"use client";

import React, { useRef } from "react";
import { useTranslations } from "next-intl";
import Button from "@mui/material/Button";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import logger from "@/lib/logger";
import { useChatStore } from "@/store/chatStore";
import { useSnackbar } from "@/hooks/useSnackbar";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useHasExistingProfileData, getImportMessage } from "@/lib/tutorial/profileDetection";

const ProfilePdfImportButton: React.FC = () => {
  const t = useTranslations("app.profile.pdfImport");
  const tCommon = useTranslations("common");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { setChatDrawerOpen } = useUiStore();
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const { showSnackbar } = useSnackbar();
  const isAgentProcessing = useChatStore((state) =>
    Object.values(state.sessions).some(
      (session) =>
        session.streamState === "connecting" ||
        session.streamState === "streaming"
    )
  );
  const { modelGroup, fastModelId, qualityModelId, bestModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId, bestModelId);

  // Check for existing profile data (will fetch if not cached)
  const { hasData: hasExistingProfile, isLoading: profileCheckLoading } = useHasExistingProfileData();

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    // Clear now: a refused file left in the input would fire no change event when picked again.
    event.target.value = "";

    if (file.size > 2 * 1024 * 1024) {
      logger.error("File size exceeds 2MB limit.");
      showSnackbar(t("tooLarge"), "error");
      return;
    }

    if (file.type !== "application/pdf") {
      logger.error("Invalid file type. Only PDF is allowed.");
      showSnackbar(t("invalidType"), "error");
      return;
    }

    try {
      // Re-check at upload time using current cache state
      const message = getImportMessage(file.name, hasExistingProfile, tCommon);

      const payload = {
        user_message: message,
        model_group: modelGroup,
        provider: activeModel.provider,
      };
      createSessionWithInitialAction(payload, file);
      setChatDrawerOpen(true);
    } catch (error) {
      logger.error("[ProfilePdfImportButton] Failed to create session:", error);
      showSnackbar(t("failed"), "error");
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <>
      <input
        type="file"
        accept=".pdf"
        style={{ display: "none" }}
        ref={fileInputRef}
        onChange={handleFileChange}
      />
      <Button
        variant="outlined"
        color="inherit"
        startIcon={<PictureAsPdfIcon />}
        onClick={handleButtonClick}
        disabled={isAgentProcessing || profileCheckLoading}
      >
        {hasExistingProfile ? t("update") : t("import")}
      </Button>
    </>
  );
};

export default ProfilePdfImportButton;
