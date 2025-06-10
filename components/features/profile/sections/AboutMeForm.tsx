"use client";

import React, { useState, useEffect } from "react";
import { AboutMeData } from "@/store/profileSlices/types";

import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button"; // Keep for the "Add" highlight button
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack"; // Stack is used for layout
// Chip is no longer directly used if HighlightsManager handles its own display/editing items

// Icons
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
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

interface AboutMeFormProps {
  initialData: AboutMeData;
  onApply: (data: AboutMeData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const AboutMeForm: React.FC<AboutMeFormProps> = ({
  initialData,
  onApply,
  onCancel,
  isLoading = false, // Default to false
}) => {
  const [formData, setFormData] = useState<AboutMeData>(initialData);
  // currentHighlight state is removed, HighlightsManager will handle its own input

  useEffect(() => {
    setFormData(initialData);
  }, [initialData]);

  const handleDescriptionChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setFormData((prev) => ({ ...prev, description: event.target.value }));
  };

  const handleHighlightsChange = (newHighlights: string[] | null) => {
    setFormData((prev) => ({ ...prev, highlights: newHighlights }));
  };

  // handleAddHighlight and handleRemoveHighlight are removed,
  // HighlightsManager will call onHighlightsChange directly.

  const handleMetadataChange = (newMetadata: Record<string, unknown>) => {
    setFormData((prev) => ({ ...prev, metadata: newMetadata }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(formData);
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
      onClick: handleSubmit, // This will be caught by the form's onSubmit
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
          onSubmit={handleSubmit}
          noValidate
          autoComplete="off"
        >
          <FormSubSection
            title="About Me" // Changed from "Your Story" to match section title
            icon={PersonOutlineIcon}
          >
            <TextField
              name="description"
              label="About Me Description"
              multiline
              rows={6}
              fullWidth
              value={formData.description || ""}
              onChange={handleDescriptionChange}
              placeholder="Tell us a bit about yourself, your career aspirations, and what you're passionate about."
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
            />
          </FormSubSection>

          <FormSubSection
            title="Highlights"
            icon={ListAltIcon}
            tooltip="Add specific achievements or key points about yourself."
          >
            <HighlightsManager
              highlights={formData.highlights || []}
              onHighlightsChange={handleHighlightsChange}
              disabled={isLoading}
            />
          </FormSubSection>

          <FormSubSection title="Facts" icon={FactCheckIcon} noDivider>
            <MetadataEditor
              initialData={formData.metadata || {}}
              onDataChange={handleMetadataChange}
            />
          </FormSubSection>

          <FormActionButtons buttons={actionButtons} showTopBorder />
        </Box>
      </CardContent>
    </Card>
  );
};

export default AboutMeForm;
