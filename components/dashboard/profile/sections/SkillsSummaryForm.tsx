"use client";

import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SkillsSummaryData } from "@/store/profileSlices/types";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";
import SummarizeIcon from "@mui/icons-material/Summarize";
import ListAltIcon from "@mui/icons-material/ListAlt";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import { MetadataEditor } from "@/components/dashboard/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/dashboard/profile/shared";
import {
  skillsSummarySchema,
  SkillsSummaryFormData,
} from "@/lib/validation/schemas/skillsSummarySchema";

interface SkillsSummaryFormProps {
  initialData: SkillsSummaryData;
  onApply: (data: SkillsSummaryFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const SkillsSummaryForm: React.FC<SkillsSummaryFormProps> = ({
  initialData,
  onApply,
  onCancel,
  isLoading = false,
}) => {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<SkillsSummaryFormData>({
    resolver: zodResolver(skillsSummarySchema),
    defaultValues: {
      description: initialData?.description || "",
      highlights: initialData?.highlights || [],
      metadata: initialData?.metadata || null,
    },
  });

  const handleFormSubmit: SubmitHandler<SkillsSummaryFormData> = (data) => {
    onApply(data);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-skills-summary",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
    },
    {
      id: "apply-skills-summary",
      label: "Save Changes",
      onClick: handleSubmit(handleFormSubmit),
      variant: "contained",
      startIcon: <SaveIcon />,
      type: "submit",
      disabled: isLoading,
    },
  ];

  return (
    <Card
      variant="outlined"
      sx={{ ...stylePatterns.card(theme), overflow: "auto" }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box
          component="form"
          onSubmit={handleSubmit(handleFormSubmit)}
          noValidate
          autoComplete="off"
        >
          <FormSubSection title="Skills Summary" icon={SummarizeIcon}>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Skills Summary Description"
                  multiline
                  rows={6}
                  fullWidth
                  placeholder="Provide a concise summary of your key skills and expertise."
                  variant="outlined"
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.description}
                  helperText={errors.description?.message}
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
            title="Key Skills/Highlights"
            icon={ListAltIcon}
            tooltip="List specific skills or achievements that highlight your expertise."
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

export default SkillsSummaryForm;
