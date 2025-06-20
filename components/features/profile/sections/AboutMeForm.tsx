"use client";

import React, { useState, useEffect } from "react";
import { AboutMeData, ProfileLink } from "@/store/profileSlices/types";

import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";

// Icons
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
  isLoading = false,
}) => {
  const [formData, setFormData] = useState<AboutMeData>(initialData);

  useEffect(() => {
    setFormData(initialData);
  }, [initialData]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLinksChange = (newLinks: ProfileLink[]) => {
    setFormData((prev) => ({ ...prev, links: newLinks }));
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
      id: "cancel-about-me",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
    },
    {
      id: "apply-about-me",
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
          <FormSubSection title="Personal Details" icon={PersonOutlineIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  name="name"
                  label="First Name"
                  fullWidth
                  value={formData.name || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  name="lastName"
                  label="Last Name"
                  fullWidth
                  value={formData.lastName || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  name="email"
                  label="Email"
                  fullWidth
                  value={formData.email || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  name="phone"
                  label="Phone"
                  fullWidth
                  value={formData.phone || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="location"
                  label="Location"
                  fullWidth
                  value={formData.location || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Description" icon={PersonOutlineIcon}>
            <TextField
              name="description"
              label="About Me Description"
              multiline
              rows={6}
              fullWidth
              value={formData.description || ""}
              onChange={handleChange}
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

          <FormSubSection
            title="Links"
            icon={ListAltIcon}
            tooltip="Add links to your portfolio, social media, etc."
          >
            <LinksManager
              links={formData.links || []}
              onLinksChange={handleLinksChange}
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
