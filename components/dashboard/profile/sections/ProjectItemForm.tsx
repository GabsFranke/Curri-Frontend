"use client";

import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import InputAdornment from "@mui/material/InputAdornment";
import { useTheme } from "@mui/material/styles"; // Added for theme
import { stylePatterns } from "@/styles/themeUtils"; // Added for stylePatterns

import TitleIcon from "@mui/icons-material/Title";
import LinkIcon from "@mui/icons-material/Link";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";

import { ProjectItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/dashboard/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/dashboard/profile/shared";
import {
  projectItemSchema,
  ProjectItemFormData,
} from "@/lib/validation/schemas/projectSchema";

interface ProjectItemFormProps {
  initialData?: ProjectItem | null;
  onSubmit: (data: ProjectItemFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const ProjectItemForm: React.FC<ProjectItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}) => {
  const theme = useTheme(); // Added theme hook

  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<ProjectItemFormData>({
    resolver: zodResolver(projectItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      project_name: initialData?.project_name || "",
      role: initialData?.role || "",
      project_url: initialData?.project_url || "",
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
      display_order: initialData?.display_order || 0,
    },
  });

  const handleFormSubmit: SubmitHandler<ProjectItemFormData> = (data) => {
    onSubmit(data);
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
      onClick: handleSubmit(handleFormSubmit),
      variant: "contained",
      startIcon: <SaveIcon />,
      type: "submit",
      isLoading: isLoading,
      disabled: isLoading,
    },
  ];

  return (
    <Card
      elevation={0}
      sx={{
        ...stylePatterns.card(theme),
        overflow: "visible",
        boxShadow: "none",
      }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box
          component="form"
          onSubmit={handleSubmit(handleFormSubmit)}
          noValidate
        >
          <FormSubSection title="Project Details" icon={TitleIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="project_name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Project Name"
                      autoFocus
                      variant="outlined"
                      error={!!errors.project_name}
                      helperText={errors.project_name?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="role"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Your Role"
                      placeholder="e.g., Developer, Designer, Project Manager"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <WorkOutlineIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      error={!!errors.role}
                      helperText={errors.role?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="project_url"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Project URL"
                      placeholder="e.g., https://github.com/user/project"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <LinkIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      error={!!errors.project_url}
                      helperText={errors.project_url?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Project Description" icon={DescriptionIcon}>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Description"
                  multiline
                  rows={4}
                  placeholder="Describe the project, your contributions, technologies used, and outcomes..."
                  helperText={
                    errors.description?.message ||
                    "Provide a clear and concise overview of the project."
                  }
                  error={!!errors.description}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                />
              )}
            />
          </FormSubSection>

          <FormSubSection
            title="Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific achievements or key features of the project"
          >
            <Controller
              name="highlights"
              control={control}
              render={({ field }) => (
                <HighlightsManager
                  highlights={field.value || []}
                  onHighlightsChange={(newHighlights) =>
                    setValue("highlights", newHighlights, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  disabled={isLoading}
                />
              )}
            />
          </FormSubSection>

          <FormSubSection
            title="Additional Details"
            icon={FactCheckIcon}
            noDivider
          >
            <Controller
              name="metadata"
              control={control}
              render={({ field }) => (
                <MetadataEditor
                  initialData={field.value || {}}
                  onDataChange={(newMetadata) => {
                    setValue("metadata", newMetadata || {}, {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                  }}
                />
              )}
            />
          </FormSubSection>

          <FormActionButtons buttons={actionButtons} showTopBorder />
        </Box>
      </CardContent>
    </Card>
  );
};

export default ProjectItemForm;
