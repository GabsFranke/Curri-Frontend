"use client";

import React, { useState, useEffect } from "react";
import { SkillsSummaryData } from "@/store/profileSlices/types";

import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";

// Icons
import SummarizeIcon from "@mui/icons-material/Summarize";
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

interface SkillsSummaryFormProps {
  initialData: SkillsSummaryData;
  onApply: (data: SkillsSummaryData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const SkillsSummaryForm: React.FC<SkillsSummaryFormProps> = ({
  initialData,
  onApply,
  onCancel,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState<SkillsSummaryData>(initialData);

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

  const handleMetadataChange = (newMetadata: Record<string, unknown>) => {
    setFormData((prev) => ({ ...prev, metadata: newMetadata }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(formData);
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
      onClick: handleSubmit,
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
          <FormSubSection title="Skills Summary" icon={SummarizeIcon}>
            <TextField
              name="description"
              label="Skills Summary Description"
              multiline
              rows={6}
              fullWidth
              value={formData.description || ""}
              onChange={handleDescriptionChange}
              placeholder="Provide a concise summary of your key skills and expertise."
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
            />
          </FormSubSection>

          <FormSubSection
            title="Key Skills/Highlights"
            icon={ListAltIcon}
            tooltip="List specific skills or achievements that highlight your expertise."
          >
            <HighlightsManager
              highlights={formData.highlights || []}
              onHighlightsChange={handleHighlightsChange}
              disabled={isLoading}
            />
          </FormSubSection>

          <FormSubSection
            title="Additional Details"
            icon={FactCheckIcon}
            noDivider
          >
            {" "}
            {/* Changed title */}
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

export default SkillsSummaryForm;
