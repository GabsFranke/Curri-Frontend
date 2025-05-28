"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
// import { useProfileStore } from "@/store/profileStore"; // To be used for state management

interface ProfileSectionEditorProps {
  sectionTitle: string;
  sectionName:
    | "aboutMe"
    | "experience"
    | "education"
    | "skills"
    | "skillsSummary"
    | "certifications"
    | "projects"
    | "publications"
    | "awards"
    | "volunteerExperience";
  children: React.ReactNode; // For rendering specific forms or display components
  onSave: () => void; // Placeholder for save action
  onCancel: () => void; // Placeholder for cancel action
  isDirty: boolean; // From store, to enable/disable save
  // onAiSync?: () => void; // Placeholder for AI sync action
}

const ProfileSectionEditor: React.FC<ProfileSectionEditorProps> = ({
  sectionTitle,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  sectionName,
  children,
  onSave,
  onCancel,
  isDirty,
  // onAiSync,
}) => {
  // Example: const { workingCopy, isDirty } = useProfileStore(state => state[sectionName]);
  // The actual data loading and state management will be more complex and involve the store.

  return (
    <Paper elevation={2} sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
        }}
      >
        <Typography variant="h6" component="h3">
          {sectionTitle}
        </Typography>
        <Box>
          {/* {onAiSync && (
            <Button onClick={onAiSync} size="small" sx={{ mr: 1 }}>
              AI Sync {sectionTitle}
            </Button>
          )} */}
          <Button
            onClick={onCancel}
            size="small"
            sx={{ mr: 1 }}
            disabled={!isDirty}
          >
            Cancel
          </Button>
          <Button
            onClick={onSave}
            variant="contained"
            size="small"
            disabled={!isDirty}
          >
            Save {sectionTitle}
          </Button>
        </Box>
      </Box>
      {children}
    </Paper>
  );
};

export default ProfileSectionEditor;
