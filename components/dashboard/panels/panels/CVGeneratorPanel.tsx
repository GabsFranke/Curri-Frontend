"use client";

import React, { useState } from "react";
import { Box, TextField, Button, CircularProgress } from "@mui/material";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useChatContextStore } from "@/store/chatContextStore";
import type { InvokeAgentPayload } from "@/lib/apiClient";
import { generateCvMessage, withInstructions } from "@/lib/chat/cvAgentMessages";
import CvInstructionsField from "@/components/dashboard/chat/CvInstructionsField";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useSnackbar } from "@/hooks/useSnackbar";
import logger from "@/lib/logger";

const CVGeneratorPanel = () => {
  // Use specific selectors to prevent unnecessary re-renders
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const addJobToContext = useChatContextStore((state) => state.addJobToContext);
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [jobPostUrl, setJobPostUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);
  const { showSnackbar } = useSnackbar();

  const handleClearForm = () => {
    setJobTitle("");
    setCompany("");
    setJobDescription("");
    setJobPostUrl("");
    setInstructions("");
  };

  const handleGenerateCv = async () => {
    if (!jobDescription.trim()) {
      showSnackbar("Please enter a job description", "warning");
      return;
    }
    setIsLoading(true);

    // Build a concise user message - the full context is passed separately
    const userMessage = withInstructions(generateCvMessage(jobTitle, company), instructions);

    try {
      // Add job details to chat context
      addJobToContext({
        jobTitle: jobTitle || undefined,
        companyName: company || undefined,
        jobDescription: jobDescription,
        jobPostUrl: jobPostUrl || undefined,
      });

      const payload: Omit<InvokeAgentPayload, "session_id"> = {
        target_agent_id: "application_coordinator", // Direct routing to application coordinator
        user_message: userMessage,
        model_group: modelGroup,
        provider: activeModel.provider || 'openai',
        context: {
          jobTitle: jobTitle || undefined,
          companyName: company || undefined,
          jobDescription: jobDescription,
          jobPostUrl: jobPostUrl || undefined,
        },
      };
      
      createSessionWithInitialAction(payload);
      setChatDrawerOpen(true);
    } catch (error) {
      logger.error("[CVGeneratorPanel] Failed to create session:", error);
      showSnackbar("Failed to start CV generation. Please try again.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box
      p={2}
      sx={{ height: "100%", display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ flexGrow: 1, overflowY: "auto" }}>
        <TextField
          label="Job Description"
          multiline
          rows={8}
          fullWidth
          required
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          sx={{ mb: 2, mt: 1 }}
        />
        <TextField
          label="Job Title"
          fullWidth
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
          sx={{ mb: 2 }}
        />
        <TextField
          label="Company Name"
          fullWidth
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          sx={{ mb: 2 }}
        />
        <TextField
          label="Job Post Link"
          fullWidth
          value={jobPostUrl}
          onChange={(e) => setJobPostUrl(e.target.value)}
          sx={{ mb: 2 }}
        />
        <CvInstructionsField value={instructions} onChange={setInstructions} disabled={isLoading} sx={{ mb: 2 }} />
      </Box>
      <Box sx={{ display: "flex", gap: 1, mt: "auto" }}>
        <Button
          type="button"
          variant="outlined"
          onClick={handleClearForm}
          disabled={isLoading || (!jobTitle && !company && !jobDescription && !jobPostUrl && !instructions)}
          sx={{ flex: "0 0 auto" }}
        >
          Clear
        </Button>
        <Button
          type="button"
          variant="contained"
          fullWidth
          onClick={handleGenerateCv}
          disabled={isLoading || !jobDescription.trim()}
          startIcon={isLoading ? <CircularProgress size={20} /> : null}
        >
          Generate CV
        </Button>
      </Box>
    </Box>
  );
};

export default CVGeneratorPanel;
