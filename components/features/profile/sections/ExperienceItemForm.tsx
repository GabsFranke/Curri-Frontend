"use client";

import React, { useState, useEffect } from "react";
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
import dayjs, { Dayjs } from "dayjs";
import BusinessIcon from "@mui/icons-material/Business";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import { ExperienceItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/features/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/features/profile/shared";

interface ExperienceItemFormProps {
  initialData?: ExperienceItem | null;
  onSubmit: (data: ExperienceItem) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const ExperienceItemForm: React.FC<ExperienceItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState<{
    job_title: string;
    company_name: string;
    location: string;
    startDate: Dayjs | null;
    endDate: Dayjs | null;
    description: string;
    metadata: Record<string, unknown>;
    display_order?: number;
    highlights?: string[] | null;
  }>({
    job_title: "",
    company_name: "",
    location: "",
    startDate: null,
    endDate: null,
    description: "",
    metadata: {},
  });

  const [isCurrentJob, setIsCurrentJob] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        job_title: initialData.job_title || "",
        company_name: initialData.company_name || "",
        location: initialData.location || "",
        startDate: initialData.startDate ? dayjs(initialData.startDate) : null,
        endDate: initialData.endDate ? dayjs(initialData.endDate) : null,
        description: initialData.description || "",
        metadata: initialData.metadata || {},
        display_order: initialData.display_order,
        highlights: initialData.highlights || [],
      });
      setIsCurrentJob(!initialData.endDate);
    } else {
      setFormData({
        job_title: "",
        company_name: "",
        location: "",
        startDate: null,
        endDate: null,
        description: "",
        metadata: {},
        highlights: [],
      });
      setIsCurrentJob(false);
    }
  }, [initialData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleDateChange =
    (name: "startDate" | "endDate") => (date: Dayjs | null) => {
      setFormData((prev) => ({ ...prev, [name]: date }));
    };

  const handleCurrentJobChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setIsCurrentJob(event.target.checked);
    if (event.target.checked) {
      setFormData((prev) => ({ ...prev, endDate: null }));
    }
  };

  const handleHighlightsChange = (updatedHighlights: string[] | null) => {
    setFormData((prev) => ({
      ...prev,
      highlights: updatedHighlights || [],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submissionData: ExperienceItem = {
      id: initialData?.id || Date.now().toString(),
      job_title: formData.job_title,
      company_name: formData.company_name,
      location: formData.location,
      startDate: formData.startDate ? formData.startDate.toISOString() : "",
      endDate:
        isCurrentJob || !formData.endDate ? "" : formData.endDate.toISOString(),
      description: formData.description,
      metadata: formData.metadata || {},
      display_order: formData.display_order || 0,
      highlights: formData.highlights || [],
    };
    onSubmit(submissionData);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-experience",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-experience",
      label: initialData ? "Save Changes" : "Add Experience",
      onClick: handleSubmit, // Will be caught by form's onSubmit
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
      {" "}
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        {" "}
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <FormSubSection title="Position Details" icon={BusinessIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="job_title"
                  required
                  fullWidth
                  label="Job Title"
                  value={formData.job_title || ""}
                  onChange={handleChange}
                  autoFocus
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="company_name"
                  required
                  fullWidth
                  label="Company Name"
                  value={formData.company_name || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="location"
                  fullWidth
                  label="Location"
                  placeholder="e.g., San Francisco, CA or Remote"
                  value={formData.location || ""}
                  onChange={handleChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LocationOnIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Employment Period" icon={CalendarTodayIcon}>
            <Grid container spacing={3} alignItems="flex-start">
              <Grid size={{ xs: 12, md: 5 }}>
                <DatePicker
                  label="Start Date"
                  value={formData.startDate}
                  onChange={handleDateChange("startDate")}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      required: true,
                      name: "startDate",
                      sx: { "& .MuiOutlinedInput-root": { borderRadius: 2 } },
                    },
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <DatePicker
                  label="End Date"
                  value={isCurrentJob ? null : formData.endDate}
                  onChange={handleDateChange("endDate")}
                  disabled={isCurrentJob}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      name: "endDate",
                      sx: { "& .MuiOutlinedInput-root": { borderRadius: 2 } },
                    },
                  }}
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
                      checked={isCurrentJob}
                      onChange={handleCurrentJobChange}
                      name="currentJob"
                      color="primary"
                    />
                  }
                  label="Current Role"
                  labelPlacement="top"
                  sx={{ textAlign: "center" }}
                />
              </Grid>
            </Grid>
            {isCurrentJob && (
              <Alert
                severity="info"
                sx={{
                  mt: 3,
                  borderRadius: 2,
                }} /* icon={<InfoOutlinedIcon />} // Icon is part of Alert */
              >
                This position is marked as your current role
              </Alert>
            )}
          </FormSubSection>

          <FormSubSection
            title="Key Responsibilities & Achievements"
            icon={DescriptionIcon}
          >
            <TextField
              name="description"
              required
              fullWidth
              label="Description"
              multiline
              rows={4}
              value={formData.description || ""}
              onChange={handleChange}
              placeholder="Describe your key responsibilities, achievements, and impact in this role..."
              helperText="Highlight your most significant contributions and accomplishments"
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
            />
          </FormSubSection>

          <FormSubSection
            title="Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific achievements, awards, or notable accomplishments"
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
              onDataChange={(newMetadata) => {
                setFormData((prev) => ({
                  ...prev,
                  metadata: newMetadata || {},
                }));
              }}
            />
          </FormSubSection>

          <FormActionButtons buttons={actionButtons} showTopBorder />
        </Box>
      </CardContent>
    </Card>
  );
};

export default ExperienceItemForm;
