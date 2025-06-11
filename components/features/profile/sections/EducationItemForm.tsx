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

// Icons
import SchoolIcon from "@mui/icons-material/School"; // For Institution
import MenuBookIcon from "@mui/icons-material/MenuBook"; // For Degree/Field of Study
import GradeIcon from "@mui/icons-material/Grade"; // For Grade
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents"; // Highlights
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck"; // Metadata

import { EducationItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/features/profile/shared/MetadataEditor";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/features/profile/shared";

interface EducationItemFormProps {
  initialData?: EducationItem | null;
  onSubmit: (data: EducationItem) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const EducationItemForm: React.FC<EducationItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState<{
    institution_name: string;
    degree_name: string;
    fieldOfStudy: string;
    startDate: Dayjs | null;
    endDate: Dayjs | null;
    grade: string;
    description: string;
    metadata: Record<string, unknown>;
    display_order?: number;
    highlights?: string[] | null;
  }>({
    institution_name: "",
    degree_name: "",
    fieldOfStudy: "",
    startDate: null,
    endDate: null,
    grade: "",
    description: "",
    metadata: {},
    highlights: [],
  });

  const [isCurrentlyEnrolled, setIsCurrentlyEnrolled] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        institution_name: initialData.institution_name || "",
        degree_name: initialData.degree_name || "",
        fieldOfStudy: initialData.fieldOfStudy || "",
        startDate: initialData.startDate ? dayjs(initialData.startDate) : null,
        endDate: initialData.endDate ? dayjs(initialData.endDate) : null,
        grade: initialData.grade || "",
        description: initialData.description || "",
        metadata: initialData.metadata || {},
        display_order: initialData.display_order,
        highlights: initialData.highlights || [],
      });
      setIsCurrentlyEnrolled(!initialData.endDate);
    } else {
      setFormData({
        institution_name: "",
        degree_name: "",
        fieldOfStudy: "",
        startDate: null,
        endDate: null,
        grade: "",
        description: "",
        metadata: {},
        highlights: [],
      });
      setIsCurrentlyEnrolled(false);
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

  const handleCurrentlyEnrolledChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setIsCurrentlyEnrolled(event.target.checked);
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
    const submissionData: EducationItem = {
      id: initialData?.id || `temp-${Date.now().toString()}`, // Use temp ID if new
      institution_name: formData.institution_name,
      degree_name: formData.degree_name,
      fieldOfStudy: formData.fieldOfStudy,
      startDate: formData.startDate ? formData.startDate.toISOString() : null,
      endDate:
        isCurrentlyEnrolled || !formData.endDate
          ? null
          : formData.endDate.toISOString(),
      grade: formData.grade,
      description: formData.description,
      metadata: formData.metadata || {},
      display_order: initialData?.display_order || 0, // Handle display_order for new items
      highlights: formData.highlights || [],
    };
    onSubmit(submissionData);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-education",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-education",
      label: initialData ? "Save Changes" : "Add Education",
      onClick: handleSubmit, // Will be caught by form's onSubmit
      variant: "contained",
      startIcon: <SaveIcon />,
      type: "submit",
      isLoading: isLoading,
      disabled: isLoading || !formData.institution_name, // Basic validation
    },
  ];

  return (
    <Card
      elevation={0}
      sx={{ borderRadius: 0, boxShadow: "none", overflow: "visible" }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <FormSubSection title="Institution & Degree" icon={SchoolIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="institution_name"
                  required
                  fullWidth
                  label="Institution Name"
                  value={formData.institution_name || ""}
                  onChange={handleChange}
                  autoFocus
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="degree_name"
                  fullWidth
                  label="Degree Name"
                  placeholder="e.g., Bachelor of Science, PhD"
                  value={formData.degree_name || ""}
                  onChange={handleChange}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="fieldOfStudy"
                  fullWidth
                  label="Field of Study"
                  placeholder="e.g., Computer Science, History"
                  value={formData.fieldOfStudy || ""}
                  onChange={handleChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <MenuBookIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Attendance Period" icon={CalendarTodayIcon}>
            <Grid container spacing={3} alignItems="flex-start">
              <Grid size={{ xs: 12, md: 5 }}>
                <DatePicker
                  label="Start Date"
                  value={formData.startDate}
                  onChange={handleDateChange("startDate")}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      name: "startDate",
                      sx: { "& .MuiOutlinedInput-root": { borderRadius: 2 } },
                    },
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <DatePicker
                  label="End Date (or Expected)"
                  value={isCurrentlyEnrolled ? null : formData.endDate}
                  onChange={handleDateChange("endDate")}
                  disabled={isCurrentlyEnrolled}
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
                  pt: { xs: 1, md: 0 },
                }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      checked={isCurrentlyEnrolled}
                      onChange={handleCurrentlyEnrolledChange}
                      name="currentlyEnrolled"
                      color="primary"
                    />
                  }
                  label="Currently Enrolled"
                  labelPlacement="top"
                  sx={{ textAlign: "center" }}
                />
              </Grid>
            </Grid>
            {isCurrentlyEnrolled && (
              <Alert severity="info" sx={{ mt: 3, borderRadius: 2 }}>
                This program is marked as currently in progress.
              </Alert>
            )}
          </FormSubSection>

          <FormSubSection title="Details & Achievements" icon={DescriptionIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="grade"
                  fullWidth
                  label="Grade / GPA"
                  placeholder="e.g., 3.8/4.0, First Class Honours"
                  value={formData.grade || ""}
                  onChange={handleChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <GradeIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="description"
                  fullWidth
                  label="Description / Notes"
                  multiline
                  rows={3}
                  value={formData.description || ""}
                  onChange={handleChange}
                  placeholder="Describe your studies, relevant coursework, thesis, or any notable academic activities..."
                  helperText="Optional: Add any further details about your education."
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection
            title="Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific academic achievements, awards, or scholarships"
          >
            <HighlightsManager
              highlights={formData.highlights || []}
              onHighlightsChange={handleHighlightsChange}
              disabled={isLoading}
            />
          </FormSubSection>

          <FormSubSection
            title="Additional Facts"
            icon={FactCheckIcon}
            noDivider
          >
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

export default EducationItemForm;
