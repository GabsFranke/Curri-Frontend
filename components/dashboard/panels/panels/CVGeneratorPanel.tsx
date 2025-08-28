"use client";

import React, { useState } from "react";
import {
  Box,
  TextField,
  Button,
  Typography,
  Paper,
  CardMedia,
  CircularProgress,
  useTheme,
} from "@mui/material";
import { stylePatterns, borderRadius } from "@/styles/themeUtils";
import { usePanelStore } from "@/store/panelStore";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { placeholderTemplates } from "./templateData";
import type { InvokeAgentPayload } from "@/lib/apiClient";

const CVGeneratorPanel = () => {
  // Use specific selectors to prevent unnecessary re-renders
  const theme = useTheme();
  const selectedTemplateId = usePanelStore((state) => state.selectedTemplateId);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const selectedTemplate = placeholderTemplates.find(
    (t) => t.id === selectedTemplateId
  );

  const handleGenerateCv = async () => {
    if (!jobDescription.trim()) {
      // Basic validation
      return;
    }
    setIsLoading(true);

    let userMessage = `Generate a CV based on the following job description: ${jobDescription}`;
    if (jobTitle) {
      userMessage = `Generate a CV for the role of ${jobTitle}${
        company ? ` at ${company}` : ""
      }. Job Description: ${jobDescription}`;
    }

    try {
      const payload: Omit<InvokeAgentPayload, "session_id"> = {
        target_agent_id: "cv-writer",
        user_message: userMessage,
        selected_model_group: "quality",
        setActiveAgent: true,
        context: {
          templateId: selectedTemplateId || undefined,
          jobTitle: jobTitle,
          companyName: company,
          jobDescription: jobDescription,
        },
      };
      createSessionWithInitialAction(payload);
      setChatDrawerOpen(true);
    } catch (error) {
      console.error("Failed to create session:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box
      p={2}
      sx={{ height: "100%", display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ flexGrow: 1, overflowY: "auto", pr: 1 }}>
        <TextField
          label="Job Description"
          multiline
          rows={8}
          fullWidth
          required
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          sx={{ mb: 2 }}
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
        {selectedTemplate && (
          <Paper
            variant="outlined"
            sx={{ p: 2, mb: 2, ...stylePatterns.card(theme) }}
          >
            <Typography variant="subtitle2" gutterBottom>
              Selected Template:
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <CardMedia
                component="img"
                sx={{
                  width: 60,
                  height: 80,
                  mr: 2,
                  borderRadius: borderRadius.small,
                }}
                image={selectedTemplate.previewImage}
                alt={selectedTemplate.name}
              />
              <Box>
                <Typography variant="body1" fontWeight="medium">
                  {selectedTemplate.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedTemplate.category}
                </Typography>
              </Box>
            </Box>
          </Paper>
        )}
      </Box>
      <Button
        type="button"
        variant="contained"
        fullWidth
        onClick={handleGenerateCv}
        disabled={isLoading || !jobDescription.trim()}
        startIcon={isLoading ? <CircularProgress size={20} /> : null}
        sx={{ mt: "auto" }}
      >
        Generate CV
      </Button>
    </Box>
  );
};

export default CVGeneratorPanel;
