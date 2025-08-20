"use client";

import React, { useRef } from "react";
import { Button } from "@mui/material";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import logger from "@/lib/logger";
import { useStreamingAgentStore } from "@/store/streamingAgentStore";

const ProfilePdfImportButton: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { setChatDrawerOpen } = useUiStore();
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );

  const isAgentProcessing = useStreamingAgentStore(
    (state) => state.isStreaming
  );

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      logger.error("File size exceeds 2MB limit.");
      return;
    }

    if (file.type !== "application/pdf") {
      logger.error("Invalid file type. Only PDF is allowed.");
      return;
    }

    try {
      const payload = {
        target_agent_id: "profile-importer",
        user_message: `Importing profile from ${file.name}`,
        selected_model_group: "quality" as "fast" | "quality",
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
