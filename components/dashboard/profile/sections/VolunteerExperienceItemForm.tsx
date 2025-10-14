"use client";

import React from "react";
import { useTheme } from "@mui/material/styles"; // Added for theme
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

// Icons
import BusinessIcon from "@mui/icons-material/Business";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";

import { VolunteerExperienceItem } from "@/store/profileSlices/types";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/dashboard/profile/shared";
import { MetadataEditor } from "../shared/MetadataEditor";
import {
  volunteerExperienceItemSchema,
  VolunteerExperienceItemFormData,
} from "@/lib/validation/schemas/volunteerExperienceSchema";

interface VolunteerExperienceItemFormProps {
  initialData?: VolunteerExperienceItem | null;
  onSubmit: (data: VolunteerExperienceItemFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const VolunteerExperienceItemForm: React.FC<
  VolunteerExperienceItemFormProps
> = ({ initialData, onSubmit, onCancel, isLoading = false }) => {
  const theme = useTheme(); // Added for theme
  const {
    control,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<VolunteerExperienceItemFormData>({
    resolver: zodResolver(volunteerExperienceItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      role: initialData?.role || "",
      organization: initialData?.organization || "",
      cause: initialData?.cause || "",
      start_date: initialData?.start_date || null,
      end_date: initialData?.end_date || null,
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
      display_order: initialData?.display_order || 0,
    },
  });

  const isCurrentRole = watch("end_date") === null;

  const handleCurrentRoleChange = (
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

  const handleFormSubmit: SubmitHandler<VolunteerExperienceItemFormData> = (
    data
  ) => {
    onSubmit(data);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-volunteer-experience",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-volunteer-experience",
      label: initialData ? "Save Changes" : "Add Volunteer Role",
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
      sx={{ borderRadius: 0, boxShadow: theme.shadows[0], overflow: "visible" }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box
          component="form"
          onSubmit={handleSubmit(handleFormSubmit)}
          noValidate
        >
          <FormSubSection title="Role & Organization" icon={AssignmentIndIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="role"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Role / Title"
                      autoFocus
                      variant="outlined"
                      error={!!errors.role}
                      helperText={errors.role?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                      disabled={isLoading}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="organization"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Organization Name"
                      variant="outlined"
                      error={!!errors.organization}
                      helperText={errors.organization?.message}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <BusinessIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                      disabled={isLoading}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="cause"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Cause"
                      placeholder="e.g., Animal Welfare, Education, Environmental Protection"
                      error={!!errors.cause}
                      helperText={errors.cause?.message}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <VolunteerActivismIcon color="action" />
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                      disabled={isLoading}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Volunteer Period" icon={CalendarTodayIcon}>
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
                          disabled: isLoading,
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
                      disabled={isCurrentRole || isLoading}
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
                          disabled: isCurrentRole || isLoading,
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
                      checked={isCurrentRole}
                      onChange={handleCurrentRoleChange}
                      name="currentRole"
                      color="primary"
                      disabled={isLoading}
                    />
                  }
                  label="Current Role"
                  labelPlacement="top"
                  sx={{ textAlign: "center" }}
                />
              </Grid>
            </Grid>
            {isCurrentRole && (
              <Alert
                severity="info"
                sx={{
                  mt: 3,
                  borderRadius: theme.shape.borderRadius,
                }}
              >
                This role is marked as current.
              </Alert>
            )}
          </FormSubSection>

          <FormSubSection title="Description & Impact" icon={DescriptionIcon}>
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
                  placeholder="Describe your responsibilities, contributions, and the impact of your volunteer work..."
                  helperText={
                    errors.description?.message ||
                    "Focus on what you did and achieved."
                  }
                  error={!!errors.description}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                  disabled={isLoading}
                />
              )}
            />
          </FormSubSection>

          <FormSubSection
            title="Key Contributions / Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific achievements or notable contributions during your volunteer work."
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

export default VolunteerExperienceItemForm;
