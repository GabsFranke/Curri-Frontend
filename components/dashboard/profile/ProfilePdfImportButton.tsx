"use client";

import React, { useRef } from "react";
import { IconButton, Tooltip } from "@mui/material";
import { useTheme } from "@mui/material/styles";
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
  const theme = useTheme();
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

  // Check for existing profile data (will fetch if not cached)
  const { hasData: hasExistingProfile, isLoading: profileCheckLoading } = useHasExistingProfileData();

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      logger.error("File size exceeds 2MB limit.");
      showSnackbar(
        "File size exceeds 2MB limit. Please select a smaller file.",
        "error"
      );
      return;
    }

    if (file.type !== "application/pdf") {
      logger.error("Invalid file type. Only PDF is allowed.");
      showSnackbar("Invalid file type. Only PDF files are allowed.", "error");
      return;
    }

    try {
      // Re-check at upload time using current cache state
      const message = getImportMessage(file.name, hasExistingProfile);

      const payload = {
        target_agent_id: "profiling_coordinator", // Direct routing to profiling coordinator
        user_message: message,
        model_group: modelGroup,
        provider: activeModel.provider || 'openai',
      };
      createSessionWithInitialAction(payload, file);
      setChatDrawerOpen(true);
    } catch (error) {
      logger.error("[ProfilePdfImportButton] Failed to create session:", error);
      showSnackbar("Failed to start profile import. Please try again.", "error");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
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
      <Tooltip title="Import from PDF">
        <IconButton
          onClick={handleButtonClick}
          disabled={isAgentProcessing || profileCheckLoading}
          sx={{
            backgroundColor: "primary.main",
            color: "primary.contrastText",
            "&:hover": {
              backgroundColor: "primary.dark",
              transform: "translateY(-2px)",
              boxShadow: `0 6px 16px ${theme.palette.primary.main}66`,
            },
            p: 1,
            mr: 1,
            fontWeight: 600,
          }}
        >
          <PictureAsPdfIcon />
        </IconButton>
      </Tooltip>
    </>
  );
};

export default ProfilePdfImportButton;
