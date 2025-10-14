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
import { useTheme } from "@mui/material/styles";

// Icons
import SchoolIcon from "@mui/icons-material/School";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import GradeIcon from "@mui/icons-material/Grade";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";

import { EducationItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/dashboard/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/dashboard/profile/shared";
import {
  educationItemSchema,
  EducationItemFormData,
} from "@/lib/validation/schemas/educationSchema";
import { stylePatterns } from "@/styles/themeUtils";

interface EducationItemFormProps {
  initialData?: EducationItem | null;
  onSubmit: (data: EducationItemFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const EducationItemForm: React.FC<EducationItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}) => {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<EducationItemFormData>({
    resolver: zodResolver(educationItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      institution_name: initialData?.institution_name || "",
      degree_name: initialData?.degree_name || "",
      field_of_study: initialData?.field_of_study || "",
      start_date: initialData?.start_date || null,
      end_date: initialData?.end_date || null,
      grade: initialData?.grade || "",
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
      display_order: initialData?.display_order || 0,
    },
  });

  const isCurrentlyEnrolled = watch("end_date") === null;

  const handleCurrentlyEnrolledChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (event.target.checked) {
      setValue("end_date", null, { shouldValidate: true });
    } else {
      // Set to a default value or leave it for the user to fill
      setValue("end_date", dayjs().format("YYYY-MM-DD"), {
        shouldValidate: true,
      });
    }
  };

  const handleFormSubmit: SubmitHandler<EducationItemFormData> = (data) => {
    onSubmit(data);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-education",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-education",
      label: initialData ? "Save Changes" : "Add Education",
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
          <FormSubSection title="Institution & Degree" icon={SchoolIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="institution_name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Institution Name"
                      autoFocus
                      variant="outlined"
                      error={!!errors.institution_name}
                      helperText={errors.institution_name?.message}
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
                  name="degree_name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Degree Name"
                      placeholder="e.g., Bachelor of Science, PhD"
                      variant="outlined"
                      error={!!errors.degree_name}
                      helperText={errors.degree_name?.message}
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
                  name="field_of_study"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Field of Study"
                      placeholder="e.g., Computer Science, History"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <MenuBookIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      error={!!errors.field_of_study}
                      helperText={errors.field_of_study?.message}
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

          <FormSubSection title="Attendance Period" icon={CalendarTodayIcon}>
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
                      label="End Date (or Expected)"
                      value={field.value ? dayjs(field.value) : null}
                      onChange={(date) =>
                        field.onChange(date ? date.format("YYYY-MM-DD") : null)
                      }
                      disabled={isCurrentlyEnrolled}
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
                  pt: { xs: 1, md: 0 },
                }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      checked={isCurrentlyEnrolled}
                      onChange={handleCurrentlyEnrolledChange}
                      name="currentlyEnrolled"
                      color="primary"
                    />
                  }
                  label="Currently Enrolled"
                  labelPlacement="top"
                  sx={{ textAlign: "center" }}
                />
              </Grid>
            </Grid>
            {isCurrentlyEnrolled && (
              <Alert
                severity="info"
                sx={{
                  mt: 3,
                  borderRadius: theme.shape.borderRadius,
                  backgroundColor: "background.paper",
                }}
              >
                This program is marked as currently in progress.
              </Alert>
            )}
          </FormSubSection>

          <FormSubSection title="Details & Achievements" icon={DescriptionIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="grade"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Grade / GPA"
                      placeholder="e.g., 3.8/4.0, First Class Honours"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <GradeIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      error={!!errors.grade}
                      helperText={errors.grade?.message}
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
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Description / Notes"
                      multiline
                      rows={3}
                      placeholder="Describe your studies, relevant coursework, thesis, or any notable academic activities..."
                      error={!!errors.description}
                      helperText={
                        errors.description?.message ||
                        "Optional: Add any further details about your education."
                      }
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

          <FormSubSection
            title="Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific academic achievements, awards, or scholarships"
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

export default EducationItemForm;
