"use client";

import React, { useRef } from "react";
import { Button } from "@mui/material";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import logger from "@/lib/logger";
import { useChatStore } from "@/store/chatStore";
import { useSnackbar } from "@/hooks/useSnackbar";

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
      <Button
        variant="contained"
        onClick={handleButtonClick}
        disabled={isAgentProcessing}
      >
        Import from PDF
      </Button>
    </>
  );
};

export default ProfilePdfImportButton;
