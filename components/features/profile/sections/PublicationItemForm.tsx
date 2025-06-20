import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import { PublicationItem } from "@/store/profileSlices/types";
import FormActionButtons from "@/components/features/profile/shared/FormActionButtons";
import {
  HighlightsManager,
  FormSubSection,
} from "@/components/features/profile/shared";
import { MetadataEditor } from "@/components/features/profile/shared/MetadataEditor";
import BusinessIcon from "@mui/icons-material/Business";
import DescriptionIcon from "@mui/icons-material/Description";
import LinkIcon from "@mui/icons-material/Link";
import EventIcon from "@mui/icons-material/Event";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs, { Dayjs } from "dayjs";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";

// Define the Zod schema for validation
const publicationItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Title is required"),
  publisher: z.string().optional().nullable(),
  publication_date: z.string().optional().nullable(),
  url: z
    .string()
    .url("Please enter a valid URL")
    .optional()
    .or(z.literal(""))
    .nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.any().optional().nullable(),
  display_order: z.number().optional(),
});

export type PublicationItemFormData = z.infer<typeof publicationItemSchema>;

interface PublicationItemFormProps {
  initialData?: PublicationItem | null;
  onSubmit: (data: PublicationItemFormData) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

const PublicationItemForm: React.FC<PublicationItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}) => {
  const {
    control,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<PublicationItemFormData>({
    resolver: zodResolver(publicationItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      title: initialData?.title || "",
      publisher: initialData?.publisher || "",
      publication_date: initialData?.publication_date || null, // Keep as string or null for RHF
      url: initialData?.url || "",
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
      display_order: initialData?.display_order || 0,
    },
  });

  const handleFormSubmit: SubmitHandler<PublicationItemFormData> = (data) => {
    onSubmit(data);
  };

  return (
    <Box component="form" onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <FormSubSection title="Publication Details" icon={BusinessIcon}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12 }}>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Title"
                  variant="outlined"
                  fullWidth
                  required
                  error={!!errors.title}
                  helperText={errors.title?.message}
                  autoFocus
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="publisher"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Publisher"
                  variant="outlined"
                  fullWidth
                  error={!!errors.publisher}
                  helperText={errors.publisher?.message}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="publication_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Publication Date"
                  value={field.value ? dayjs(field.value) : null}
                  onChange={(date: Dayjs | null) =>
                    field.onChange(date ? date.format("YYYY-MM-DD") : null)
                  }
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      variant: "outlined",
                      error: !!errors.publication_date,
                      helperText: errors.publication_date?.message,
                      InputProps: {
                        startAdornment: (
                          <EventIcon color="action" sx={{ mr: 1 }} />
                        ),
                      },
                      sx: {
                        "& .MuiOutlinedInput-root": { borderRadius: 2 },
                      },
                    },
                  }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Controller
              name="url"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="URL"
                  variant="outlined"
                  fullWidth
                  type="url"
                  error={!!errors.url}
                  helperText={errors.url?.message}
                  InputProps={{
                    startAdornment: <LinkIcon color="action" sx={{ mr: 1 }} />,
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              )}
            />
          </Grid>
        </Grid>
      </FormSubSection>

      <FormSubSection title="Summary / Abstract" icon={DescriptionIcon}>
        <Controller
          name="description"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Description"
              variant="outlined"
              fullWidth
              multiline
              rows={4}
              error={!!errors.description}
              helperText={errors.description?.message}
              placeholder="Provide a brief summary or abstract of the publication."
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
            />
          )}
        />
      </FormSubSection>

      <FormSubSection
        title="Highlights"
        icon={EmojiEventsIcon}
        tooltip="List key findings, contributions, or notable aspects of this publication."
      >
        <HighlightsManager
          highlights={watch("highlights") || []}
          onHighlightsChange={(newHighlights) =>
            setValue("highlights", newHighlights, {
              shouldValidate: true,
              shouldDirty: true,
            })
          }
          disabled={isSubmitting}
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

      <FormActionButtons
        buttons={[
          {
            id: "cancel-publication",
            label: "Cancel",
            onClick: onCancel,
            variant: "outlined",
            startIcon: <CancelIcon />,
            disabled: isSubmitting,
            color: "secondary", // Retained from original
          },
          {
            id: "submit-publication",
            label: initialData ? "Save Changes" : "Add Publication",
            onClick: handleSubmit(handleFormSubmit),
            variant: "contained",
            startIcon: <SaveIcon />,
            type: "submit",
            isLoading: isSubmitting,
            disabled: isSubmitting,
            color: "primary", // Retained from original
          },
        ]}
        align="flex-end"
        showTopBorder
      />
    </Box>
  );
};

export default PublicationItemForm;
