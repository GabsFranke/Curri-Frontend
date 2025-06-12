"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import InputAdornment from "@mui/material/InputAdornment";

/**
 * Icons for the form fields and action buttons.
 */
import TitleIcon from "@mui/icons-material/Title";
import LinkIcon from "@mui/icons-material/Link";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";

import { ProjectItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/features/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/features/profile/shared";

/**
 * Props for the ProjectItemForm component.
 */
interface ProjectItemFormProps {
  /** Initial data for the form, used for editing an existing project. */
  initialData?: ProjectItem | null;
  /** Callback function to handle form submission. */
  onSubmit: (data: ProjectItem) => void;
  /** Callback function to handle form cancellation. */
  onCancel: () => void;
  /** Indicates if the form is currently submitting data. */
  isLoading?: boolean;
}

/**
 * ProjectItemForm component provides a form for adding or editing project details.
 * It includes fields for project name, role, URL, description, highlights, and metadata.
 */
const ProjectItemForm: React.FC<ProjectItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState<{
    projectName: string;
    role: string;
    projectUrl: string;
    description: string;
    metadata: Record<string, unknown>;
    display_order?: number;
    highlights?: string[] | null;
  }>({
    projectName: "",
    role: "",
    projectUrl: "",
    description: "",
    metadata: {},
    highlights: [],
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        projectName: initialData.projectName || "",
        role: initialData.role || "",
        projectUrl: initialData.projectUrl || "",
        description: initialData.description || "",
        metadata: initialData.metadata || {},
        display_order: initialData.display_order,
        highlights: initialData.highlights || [],
      });
    } else {
      setFormData({
        projectName: "",
        role: "",
        projectUrl: "",
        description: "",
        metadata: {},
        highlights: [],
      });
    }
  }, [initialData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleHighlightsChange = (updatedHighlights: string[] | null) => {
    setFormData((prev) => ({
      ...prev,
      highlights: updatedHighlights || [],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submissionData: ProjectItem = {
      id: initialData?.id || `temp-${Date.now()}`,
      projectName: formData.projectName,
      role: formData.role,
      projectUrl: formData.projectUrl,
      description: formData.description,
      metadata: formData.metadata || {},
      display_order: initialData?.display_order || 0,
      highlights: formData.highlights || [],
    };
    onSubmit(submissionData);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-project",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-project",
      label: initialData ? "Save Changes" : "Add Project",
      onClick: handleSubmit, // Will be caught by form's onSubmit
      variant: "contained",
      startIcon: <SaveIcon />,
      type: "submit",
      isLoading: isLoading,
      disabled: isLoading || !formData.projectName, // Disable if project name is empty
    },
  ];

  return (
    <Card
      elevation={0}
      sx={{ borderRadius: 0, boxShadow: "none", overflow: "visible" }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <FormSubSection title="Project Details" icon={TitleIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="projectName"
                  required
                  fullWidth
                  label="Project Name"
                  value={formData.projectName || ""}
                  onChange={handleChange}
                  autoFocus
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="role"
                  fullWidth
                  label="Your Role"
                  placeholder="e.g., Developer, Designer, Project Manager"
                  value={formData.role || ""}
                  onChange={handleChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <WorkOutlineIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="projectUrl"
                  fullWidth
                  label="Project URL"
                  placeholder="e.g., https://github.com/user/project"
                  value={formData.projectUrl || ""}
                  onChange={handleChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LinkIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Project Description" icon={DescriptionIcon}>
            <TextField
              name="description"
              fullWidth
              label="Description"
              multiline
              rows={4}
              value={formData.description || ""}
              onChange={handleChange}
              placeholder="Describe the project, your contributions, technologies used, and outcomes..."
              helperText="Provide a clear and concise overview of the project."
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
            />
          </FormSubSection>

          <FormSubSection
            title="Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific achievements or key features of the project"
          >
            <HighlightsManager
              highlights={formData.highlights || []}
              onHighlightsChange={handleHighlightsChange}
              disabled={isLoading}
            />
          </FormSubSection>

          <FormSubSection
            title="Additional Details"
            icon={FactCheckIcon}
            noDivider
          >
            <MetadataEditor
              initialData={formData.metadata || {}}
              onDataChange={(newMetadata) => {
                setFormData((prev) => ({
                  ...prev,
                  metadata: newMetadata || {},
                }));
              }}
            />
          </FormSubSection>

          <FormActionButtons buttons={actionButtons} showTopBorder />
        </Box>
      </CardContent>
    </Card>
  );
};

export default ProjectItemForm;
