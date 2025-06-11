"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";

import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import BuildIcon from "@mui/icons-material/Build";

import { SkillItem } from "@/store/profileSlices/types";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
} from "@/components/features/profile/shared";
import { SelectChangeEvent } from "@mui/material/Select";

interface SkillItemFormProps {
  initialData?: SkillItem | null;
  onSubmit: (data: SkillItem) => void;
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
  const [formData, setFormData] = useState<Partial<SkillItem>>({
    skillName: "",
    category: "",
    proficiency: "",
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        skillName: initialData.skillName || "",
        category: initialData.category || "",
        proficiency: initialData.proficiency || "",
        display_order: initialData.display_order,
      });
    } else {
      setFormData({
        skillName: "",
        category: "",
        proficiency: "",
      });
    }
  }, [initialData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (event: SelectChangeEvent<string>) => {
    const name = event.target.name as keyof Partial<SkillItem>;
    const value = event.target.value;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submissionData: SkillItem = {
      id: initialData?.id || `temp-${Date.now().toString()}`,
      skillName: formData.skillName || "",
      category: formData.category || null,
      proficiency: formData.proficiency || null,
      display_order: formData.display_order || 0,
    };
    onSubmit(submissionData);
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
      onClick: handleSubmit,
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
      sx={{ borderRadius: 0, boxShadow: "none", overflow: "visible" }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <FormSubSection title="Skill Details" icon={BuildIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="skillName"
                  required
                  fullWidth
                  label="Skill Name"
                  value={formData.skillName || ""}
                  onChange={handleChange}
                  autoFocus
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  name="category"
                  fullWidth
                  label="Category (Optional)"
                  placeholder="e.g., Programming Language, Framework, Soft Skill"
                  value={formData.category || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl
                  fullWidth
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                >
                  <InputLabel id="proficiency-label">
                    Proficiency (Optional)
                  </InputLabel>
                  <Select
                    labelId="proficiency-label"
                    id="proficiency"
                    name="proficiency"
                    value={formData.proficiency || ""}
                    onChange={handleSelectChange}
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
