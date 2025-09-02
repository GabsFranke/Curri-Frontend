import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  TextField,
  Grid,
  Card,
  CardContent,
  InputAdornment,
  useTheme,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";
import { AwardItem } from "@/store/profileSlices/types";
import HighlightsManager from "../shared/HighlightsManager";
import FormActionButtons, {
  FormActionButton,
} from "../shared/FormActionButtons";
import FormSubSection from "../shared/FormSubSection";
import { MetadataEditor } from "../shared/MetadataEditor";
import {
  awardItemSchema,
  AwardItemFormData,
} from "@/lib/validation/schemas/awardSchema";
import { stylePatterns } from "@/styles/themeUtils";

// Icons
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import DescriptionIcon from "@mui/icons-material/Description";
import StarIcon from "@mui/icons-material/Star";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import DataObjectIcon from "@mui/icons-material/DataObject";

interface AwardItemFormProps {
  initialData?: AwardItem | null;
  onSubmit: (data: AwardItemFormData) => void;
  onCancel: () => void;
  isEditMode: boolean;
  isSubmitting?: boolean;
}

const AwardItemForm: React.FC<AwardItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isEditMode,
  isSubmitting = false,
}) => {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<AwardItemFormData>({
    resolver: zodResolver(awardItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      title: initialData?.title || "",
      awarder: initialData?.awarder || "",
      date: initialData?.date || null,
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
    },
  });

  const handleFormSubmit: SubmitHandler<AwardItemFormData> = (data) => {
    onSubmit(data);
  };

  const formButtons: FormActionButton[] = [
    {
      id: "cancel-award",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      color: "secondary",
      startIcon: <CancelIcon />,
      disabled: isSubmitting,
    },
    {
      id: "save-award",
      label: isEditMode ? "Save Changes" : "Add Award",
      onClick: handleSubmit(handleFormSubmit),
      variant: "contained",
      color: "primary",
      type: "submit",
      startIcon: <SaveIcon />,
      isLoading: isSubmitting,
      disabled: isSubmitting,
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
          <FormSubSection title="Award Details" icon={EmojiEventsIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="title"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Award Title / Name"
                      autoFocus
                      error={!!errors.title}
                      helperText={errors.title?.message}
                      disabled={isSubmitting}
                      variant="outlined"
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
                  name="awarder"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Awarder / Issuing Organization"
                      disabled={isSubmitting}
                      variant="outlined"
                      error={!!errors.awarder}
                      helperText={errors.awarder?.message}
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
                  name="date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      label="Date Received"
                      value={field.value ? dayjs(field.value) : null}
                      onChange={(newDate) =>
                        field.onChange(
                          newDate ? newDate.format("YYYY-MM-DD") : null
                        )
                      }
                      slotProps={{
                        textField: {
                          fullWidth: true,
                          variant: "outlined",
                          sx: {
                            "& .MuiOutlinedInput-root": {
                              borderRadius: theme.shape.borderRadius,
                            },
                          },
                          InputProps: {
                            startAdornment: (
                              <InputAdornment position="start">
                                <CalendarTodayIcon color="action" />
                              </InputAdornment>
                            ),
                          },
                          helperText: errors.date?.message || "Optional",
                          error: !!errors.date,
                        },
                      }}
                      disabled={isSubmitting}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Description" icon={DescriptionIcon}>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Description (Optional)"
                  multiline
                  rows={4}
                  disabled={isSubmitting}
                  variant="outlined"
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                  placeholder="Provide more details about the award or honor..."
                  error={!!errors.description}
                  helperText={errors.description?.message}
                />
              )}
            />
          </FormSubSection>

          <FormSubSection title="Highlights" icon={StarIcon}>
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
                  disabled={isSubmitting}
                />
              )}
            />
          </FormSubSection>

          <FormSubSection
            title="Additional Facts / Metadata"
            icon={DataObjectIcon}
            noDivider
          >
            <Controller
              name="metadata"
              control={control}
              render={({ field }) => (
                <MetadataEditor
                  initialData={field.value || {}}
                  onDataChange={(newMetadata) =>
                    setValue("metadata", newMetadata, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
              )}
            />
          </FormSubSection>

          <FormActionButtons
            buttons={formButtons}
            showTopBorder
            sx={{ mt: 4 }}
          />
        </Box>
      </CardContent>
    </Card>
  );
};

export default AwardItemForm;
