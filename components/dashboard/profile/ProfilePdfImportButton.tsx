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
      const payload = {
        target_agent_id: "profile-importer",
        user_message: `Importing profile from ${file.name}`,
        selected_model_group: "quality" as "fast" | "quality",
        setActiveAgent: true,
      };
      createSessionWithInitialAction(payload, file);
      setChatDrawerOpen(true);
    } catch (error) {
      logger.error("Failed to create session:", error);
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
          disabled={isAgentProcessing}
          sx={{
            backgroundColor: "primary.main",
            color: "primary.contrastText",
            "&:hover": {
              backgroundColor: "primary.dark",
              transform: "translateY(-2px)",
              boxShadow:
                theme.palette.mode === "light"
                  ? "0 8px 25px rgba(245, 158, 11, 0.4)"
                  : "0 4px 12px rgba(251, 191, 36, 0.4)",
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
