"use client";

import React, { useRef } from "react";
import { Button } from "@mui/material";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import logger from "@/lib/logger";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";

const ProfilePdfImportButton: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { startSessionWithInitialAction } = useChatSessionStore();
  const { streamAgent, state: streamState } = useStreamingAgent();
  const { setChatDrawerOpen } = useUiStore();

  const isAgentProcessing =
    streamState === "connecting" || streamState === "streaming";

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      logger.error("File size exceeds 2MB limit.");
      // Optionally, show a user-facing error message
      return;
    }

    if (file.type !== "application/pdf") {
      logger.error("Invalid file type. Only PDF is allowed.");
      // Optionally, show a user-facing error message
      return;
    }

    try {
      await startSessionWithInitialAction(
        {
          target_agent_id: "profile-importer",
          user_message: `Importing profile from ${file.name}`,
          selected_model_group: "quality",
        },
        file,
        streamAgent
      );
      setChatDrawerOpen(true);
    } catch (error) {
      logger.error("Failed to invoke profile importer agent:", error);
    } finally {
      // Reset file input value to allow re-uploading the same file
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
