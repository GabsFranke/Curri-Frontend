"use client";

import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import FormControlLabel from "@mui/material/FormControlLabel";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Alert from "@mui/material/Alert";
import Switch from "@mui/material/Switch";
import InputAdornment from "@mui/material/InputAdornment";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";
import BusinessIcon from "@mui/icons-material/Business";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import { useTheme } from "@mui/material/styles"; // Added for theme
import { stylePatterns } from "@/styles/themeUtils"; // Added for stylePatterns

import { ExperienceItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/dashboard/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/dashboard/profile/shared";
import {
  experienceItemSchema,
  ExperienceItemFormData,
} from "@/lib/validation/schemas/experienceSchema";

interface ExperienceItemFormProps {
  initialData?: ExperienceItem | null;
  onSubmit: (data: ExperienceItemFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const ExperienceItemForm: React.FC<ExperienceItemFormProps> = ({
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
    watch,
    setValue,
  } = useForm<ExperienceItemFormData>({
    resolver: zodResolver(experienceItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      job_title: initialData?.job_title || "",
      company_name: initialData?.company_name || "",
      location: initialData?.location || "",
      start_date: initialData?.start_date || null,
      end_date: initialData?.end_date || null,
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
      display_order: initialData?.display_order || 0,
    },
  });

  const isCurrentJob = watch("end_date") === null;

  const handleCurrentJobChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (event.target.checked) {
      setValue("end_date", null, { shouldValidate: true });
    } else {
      setValue("end_date", dayjs().format("YYYY-MM-DD"), {
        shouldValidate: true,
      });
    }
  };

  const handleFormSubmit: SubmitHandler<ExperienceItemFormData> = (data) => {
    onSubmit(data);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-experience",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-experience",
      label: initialData ? "Save Changes" : "Add Experience",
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
          <FormSubSection title="Position Details" icon={BusinessIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="job_title"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Job Title"
                      autoFocus
                      variant="outlined"
                      error={!!errors.job_title}
                      helperText={errors.job_title?.message}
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
                  name="company_name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Company Name"
                      variant="outlined"
                      error={!!errors.company_name}
                      helperText={errors.company_name?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="location"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Location"
                      placeholder="e.g., San Francisco, CA or Remote"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <LocationOnIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      error={!!errors.location}
                      helperText={errors.location?.message}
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

          <FormSubSection title="Employment Period" icon={CalendarTodayIcon}>
            <Grid container spacing={3} alignItems="flex-start">
              <Grid size={{ xs: 12, md: 5 }}>
                <Controller
                  name="start_date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      label="Start Date"
                      value={field.value ? dayjs(field.value) : null}
                      onChange={(date) =>
                        field.onChange(date ? date.format("YYYY-MM-DD") : null)
                      }
                      slotProps={{
                        textField: {
                          fullWidth: true,
                          required: true,
                          error: !!errors.start_date,
                          helperText: errors.start_date?.message,
                          sx: {
                            "& .MuiOutlinedInput-root": {
                              borderRadius: theme.shape.borderRadius,
                            },
                          },
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <Controller
                  name="end_date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      label="End Date"
                      value={field.value ? dayjs(field.value) : null}
                      onChange={(date) =>
                        field.onChange(date ? date.format("YYYY-MM-DD") : null)
                      }
                      disabled={isCurrentJob}
                      slotProps={{
                        textField: {
                          fullWidth: true,
                          error: !!errors.end_date,
                          helperText: errors.end_date?.message,
                          sx: {
                            "& .MuiOutlinedInput-root": {
                              borderRadius: theme.shape.borderRadius,
                            },
                          },
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid
                size={{ xs: 12, md: 2 }}
                sx={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      checked={isCurrentJob}
                      onChange={handleCurrentJobChange}
                      name="currentJob"
                      color="primary"
                    />
                  }
                  label="Current Role"
                  labelPlacement="top"
                  sx={{ textAlign: "center" }}
                />
              </Grid>
            </Grid>
            {isCurrentJob && (
              <Alert
                severity="info"
                sx={{
                  mt: 3,
                  borderRadius: theme.shape.borderRadius,
                  backgroundColor: "background.paper",
                }}
              >
                This position is marked as your current role
              </Alert>
            )}
          </FormSubSection>

          <FormSubSection
            title="Key Responsibilities & Achievements"
            icon={DescriptionIcon}
          >
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  required
                  fullWidth
                  label="Description"
                  multiline
                  rows={4}
                  placeholder="Describe your key responsibilities, achievements, and impact in this role..."
                  helperText={
                    errors.description?.message ||
                    "Highlight your most significant contributions and accomplishments"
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
            tooltip="Add specific achievements, awards, or notable accomplishments"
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

          <FormSubSection title="Facts" icon={FactCheckIcon} noDivider>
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

export default ExperienceItemForm;
