"use client";

import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AboutMeData, ProfileLink } from "@/store/profileSlices/types";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ListAltIcon from "@mui/icons-material/ListAlt";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import { MetadataEditor } from "@/components/features/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/features/profile/shared";
import LinksManager from "@/components/features/profile/shared/LinksManager";
import {
  aboutMeSchema,
  AboutMeFormData,
} from "@/lib/validation/schemas/aboutMeSchema";

interface AboutMeFormProps {
  initialData: AboutMeData;
  onApply: (data: AboutMeFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const AboutMeForm: React.FC<AboutMeFormProps> = ({
  initialData,
  onApply,
  onCancel,
  isLoading = false,
}) => {
  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<AboutMeFormData>({
    resolver: zodResolver(aboutMeSchema),
    defaultValues: {
      name: initialData?.name || "",
      lastName: initialData?.lastName || "",
      email: initialData?.email || "",
      phone: initialData?.phone || "",
      location: initialData?.location || "",
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      links: initialData?.links || [],
      metadata: initialData?.metadata || null,
    },
  });

  const handleFormSubmit: SubmitHandler<AboutMeFormData> = (data) => {
    onApply(data);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-about-me",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
    },
    {
      id: "apply-about-me",
      label: "Save Changes",
      onClick: handleSubmit(handleFormSubmit),
      variant: "contained",
      startIcon: <SaveIcon />,
      type: "submit",
      disabled: isLoading,
    },
  ];

  return (
    <Card variant="outlined" sx={{ overflow: "auto" }}>
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box
          component="form"
          onSubmit={handleSubmit(handleFormSubmit)}
          noValidate
          autoComplete="off"
        >
          <FormSubSection title="Personal Details" icon={PersonOutlineIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="First Name"
                      fullWidth
                      variant="outlined"
                      error={!!errors.name}
                      helperText={errors.name?.message}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="lastName"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Last Name"
                      fullWidth
                      variant="outlined"
                      error={!!errors.lastName}
                      helperText={errors.lastName?.message}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="email"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Email"
                      fullWidth
                      variant="outlined"
                      error={!!errors.email}
                      helperText={errors.email?.message}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="phone"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Phone"
                      fullWidth
                      variant="outlined"
                      error={!!errors.phone}
                      helperText={errors.phone?.message}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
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
                      label="Location"
                      fullWidth
                      variant="outlined"
                      error={!!errors.location}
                      helperText={errors.location?.message}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Description" icon={PersonOutlineIcon}>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="About Me Description"
                  multiline
                  rows={6}
                  fullWidth
                  placeholder="Tell us a bit about yourself, your career aspirations, and what you're passionate about."
                  variant="outlined"
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.description}
                  helperText={errors.description?.message}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              )}
            />
          </FormSubSection>

          <FormSubSection
            title="Highlights"
            icon={ListAltIcon}
            tooltip="Add specific achievements or key points about yourself."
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
            title="Links"
            icon={ListAltIcon}
            tooltip="Add links to your portfolio, social media, etc."
          >
            <Controller
              name="links"
              control={control}
              render={({ field }) => (
                <LinksManager
                  links={field.value || []}
                  onLinksChange={(newLinks: ProfileLink[]) =>
                    setValue("links", newLinks, {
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

export default AboutMeForm;
