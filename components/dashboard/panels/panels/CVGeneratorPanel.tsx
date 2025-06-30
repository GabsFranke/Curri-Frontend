"use client";

import React from "react";
import {
  Box,
  TextField,
  Button,
  Typography,
  Paper,
  CardMedia,
} from "@mui/material";
import { usePanelStore } from "@/store/panelStore";
import { useActiveTaskStore } from "@/store/activeTaskStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { placeholderTemplates } from "./templateData";

const CVGeneratorPanel = () => {
  const { selectedTemplateId } = usePanelStore();
  const { startNewTask } = useActiveTaskStore();
  const { createNewChatSession } = useChatSessionStore();

  const selectedTemplate = placeholderTemplates.find(
    (t) => t.id === selectedTemplateId
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const jobDescription = data.get("jobDescription") as string;
    const jobTitle = data.get("jobTitle") as string;
    const companyName = data.get("companyName") as string;

    // const prompt = `Job Description: ${jobDescription}\nJob Title: ${jobTitle}\nCompany Name: ${companyName}\nTemplate ID: ${selectedTemplateId}`;

    // This is a simplified integration. In a real scenario,
    // you would likely call an API that starts the CV writer agent.
    startNewTask("cv-writer", {
      jobDescription,
      jobTitle,
      companyName,
      templateId: selectedTemplateId,
    });

    const newSessionId = await createNewChatSession();
    // In a real app, you'd likely have a more sophisticated way
    // to add messages to the newly created session.
    console.log(
      `New chat session created: ${newSessionId}. Add initial message here.`
    );
  };

  return (
    <Box
      p={2}
      component="form"
      onSubmit={handleSubmit}
      sx={{ height: "100%", display: "flex", flexDirection: "column" }}
    >
      <Typography variant="h6" gutterBottom>
        CV Generator
      </Typography>
      <Box sx={{ flexGrow: 1, overflowY: "auto", pr: 1 }}>
        <TextField
          name="jobDescription"
          label="Job Description"
          multiline
          rows={8}
          fullWidth
          required
          sx={{ mb: 2 }}
        />
        <TextField name="jobTitle" label="Job Title" fullWidth sx={{ mb: 2 }} />
        <TextField
          name="companyName"
          label="Company Name"
          fullWidth
          sx={{ mb: 2 }}
        />
        {selectedTemplate && (
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
              Selected Template:
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <CardMedia
                component="img"
                sx={{ width: 60, height: 80, mr: 2, borderRadius: 1 }}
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
      <Button type="submit" variant="contained" fullWidth sx={{ mt: "auto" }}>
        Generate CV
      </Button>
    </Box>
  );
};

export default CVGeneratorPanel;
