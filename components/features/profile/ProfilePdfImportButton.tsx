"use client";

import React, { useRef, useState } from "react";
import { Button, CircularProgress } from "@mui/material";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useProfileStore } from "@/store/profileStore";
import { v4 as uuidv4 } from "uuid";
// import { useUiStore } from "@/store/uiStore";
import { invokeAgent } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { AgentResponseDto } from "@/types/agent.types";

const ProfilePdfImportButton: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const setActiveSessionId = useChatSessionStore(
    (state) => state.setActiveSessionId
  );
  const applyBulkAgentSuggestions = useProfileStore(
    (state) => state.applyBulkAgentSuggestions
  );
  // const selectedModelGroup = useUiStore((state) => state.selectedModelGroup);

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

    setIsLoading(true);

    try {
      const newSessionId = uuidv4();
      const response = await invokeAgent(
        {
          target_agent_id: "profile-importer",
          session_id: newSessionId,
          user_message: "Import profile from this PDF.",
          selected_model_group: "quality",
        },
        file
      );

      const data = response.data as AgentResponseDto;

      if (data.sessionId) {
        setActiveSessionId(data.sessionId);
      } else {
        // Fallback to the one we created if not returned by backend
        setActiveSessionId(newSessionId);
      }

      if (data.profileImportSuggestions) {
        applyBulkAgentSuggestions(data.profileImportSuggestions);
      }
    } catch (error) {
      logger.error("Failed to invoke profile importer agent:", error);
    } finally {
      setIsLoading(false);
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
        disabled={isLoading}
        startIcon={isLoading ? <CircularProgress size={20} /> : null}
      >
        Import from PDF
      </Button>
    </>
  );
};

export default ProfilePdfImportButton;
