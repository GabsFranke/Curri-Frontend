"use client";

import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";

import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import BuildIcon from "@mui/icons-material/Build";

import { SkillItem } from "@/store/profileSlices/types";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
} from "@/components/dashboard/profile/shared";
import {
  skillItemSchema,
  SkillItemFormData,
} from "@/lib/validation/schemas/skillSchema";

interface SkillItemFormProps {
  initialData?: SkillItem | null;
  onSubmit: (data: SkillItemFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const proficiencyLevels = ["Beginner", "Intermediate", "Advanced", "Expert"];

const SkillItemForm: React.FC<SkillItemFormProps> = ({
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
  } = useForm<SkillItemFormData>({
    resolver: zodResolver(skillItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      skill_name: initialData?.skill_name || "",
      category: initialData?.category || "",
      proficiency: initialData?.proficiency || "",
      display_order: initialData?.display_order || 0,
    },
  });

  const handleFormSubmit: SubmitHandler<SkillItemFormData> = (data) => {
    onSubmit(data);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-skill",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-skill",
      label: initialData ? "Save Changes" : "Add Skill",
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
          <FormSubSection title="Skill Details" icon={BuildIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="skill_name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      required
                      fullWidth
                      label="Skill Name"
                      autoFocus
                      variant="outlined"
                      error={!!errors.skill_name}
                      helperText={errors.skill_name?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Category (Optional)"
                      placeholder="e.g., Programming Language, Framework, Soft Skill"
                      variant="outlined"
                      error={!!errors.category}
                      helperText={errors.category?.message}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="proficiency"
                  control={control}
                  render={({ field }) => (
                    <FormControl
                      fullWidth
                      variant="outlined"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      }}
                      error={!!errors.proficiency}
                    >
                      <InputLabel id="proficiency-label">
                        Proficiency (Optional)
                      </InputLabel>
                      <Select
                        {...field}
                        labelId="proficiency-label"
                        label="Proficiency (Optional)"
                      >
                        <MenuItem value="">
                          <em>None</em>
                        </MenuItem>
                        {proficiencyLevels.map((level) => (
                          <MenuItem key={level} value={level}>
                            {level}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormActionButtons buttons={actionButtons} showTopBorder />
        </Box>
      </CardContent>
    </Card>
  );
};

export default SkillItemForm;
