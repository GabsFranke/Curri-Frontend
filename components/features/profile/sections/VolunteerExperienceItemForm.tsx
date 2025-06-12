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
import BusinessIcon from "@mui/icons-material/Business"; // For Organization
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd"; // For Role
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism"; // For Cause
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents"; // For Highlights
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import FactCheckIcon from "@mui/icons-material/FactCheck";

import { VolunteerExperienceItem } from "@/store/profileSlices/types";
import {
  FormSubSection,
  FormActionButtons,
  FormActionButton,
  HighlightsManager,
} from "@/components/features/profile/shared";
import { MetadataEditor } from "../shared/MetadataEditor";

interface VolunteerExperienceItemFormProps {
  initialData?: VolunteerExperienceItem | null;
  onSubmit: (data: VolunteerExperienceItem) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const VolunteerExperienceItemForm: React.FC<
  VolunteerExperienceItemFormProps
> = ({ initialData, onSubmit, onCancel, isLoading = false }) => {
  const [formData, setFormData] = useState<{
    role: string;
    organization: string;
    cause: string;
    startDate: Dayjs | null;
    endDate: Dayjs | null;
    description: string;
    display_order?: number;
    metadata: Record<string, unknown>;
    highlights?: string[] | null;
  }>({
    role: "",
    organization: "",
    cause: "",
    startDate: null,
    endDate: null,
    description: "",
    metadata: {},
    highlights: [],
  });

  const [isCurrentRole, setIsCurrentRole] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        role: initialData.role || "",
        organization: initialData.organization || "",
        cause: initialData.cause || "",
        startDate: initialData.startDate ? dayjs(initialData.startDate) : null,
        endDate: initialData.endDate ? dayjs(initialData.endDate) : null,
        description: initialData.description || "",
        display_order: initialData.display_order,
        metadata: initialData.metadata || {},
        highlights: initialData.highlights || [],
      });
      setIsCurrentRole(!initialData.endDate);
    } else {
      setFormData({
        role: "",
        organization: "",
        cause: "",
        startDate: null,
        endDate: null,
        description: "",
        metadata: {},
        highlights: [],
      });
      setIsCurrentRole(false);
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

  const handleCurrentRoleChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setIsCurrentRole(event.target.checked);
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
    const submissionData: VolunteerExperienceItem = {
      id: initialData?.id || `temp-${Date.now().toString()}`, // Ensure temp ID for new items
      role: formData.role,
      organization: formData.organization,
      cause: formData.cause,
      startDate: formData.startDate ? formData.startDate.toISOString() : null, // Keep as null if not set
      endDate:
        isCurrentRole || !formData.endDate
          ? null
          : formData.endDate.toISOString(), // Keep as null if current or not set
      description: formData.description,
      display_order: formData.display_order || 0,
      highlights: formData.highlights || [],
    };
    onSubmit(submissionData);
  };

  const actionButtons: FormActionButton[] = [
    {
      id: "cancel-volunteer-experience",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      startIcon: <CancelIcon />,
      disabled: isLoading,
    },
    {
      id: "submit-volunteer-experience",
      label: initialData ? "Save Changes" : "Add Volunteer Role",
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
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <FormSubSection title="Role & Organization" icon={AssignmentIndIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="role"
                  required
                  fullWidth
                  label="Role / Title"
                  value={formData.role || ""}
                  onChange={handleChange}
                  autoFocus
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                  disabled={isLoading}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="organization"
                  required
                  fullWidth
                  label="Organization Name"
                  value={formData.organization || ""}
                  onChange={handleChange}
                  variant="outlined"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <BusinessIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                  disabled={isLoading}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="cause"
                  fullWidth
                  label="Cause"
                  placeholder="e.g., Animal Welfare, Education, Environmental Protection"
                  value={formData.cause || ""}
                  onChange={handleChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <VolunteerActivismIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                  disabled={isLoading}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Volunteer Period" icon={CalendarTodayIcon}>
            <Grid container spacing={3} alignItems="flex-start">
              <Grid size={{ xs: 12, md: 5 }}>
                <DatePicker
                  label="Start Date"
                  value={formData.startDate}
                  onChange={handleDateChange("startDate")}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      required: true, // Typically start date is required
                      name: "startDate",
                      sx: { "& .MuiOutlinedInput-root": { borderRadius: 2 } },
                      disabled: isLoading,
                    },
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <DatePicker
                  label="End Date"
                  value={isCurrentRole ? null : formData.endDate}
                  onChange={handleDateChange("endDate")}
                  disabled={isCurrentRole || isLoading}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      name: "endDate",
                      sx: { "& .MuiOutlinedInput-root": { borderRadius: 2 } },
                      disabled: isCurrentRole || isLoading,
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
                      checked={isCurrentRole}
                      onChange={handleCurrentRoleChange}
                      name="currentRole"
                      color="primary"
                      disabled={isLoading}
                    />
                  }
                  label="Current Role"
                  labelPlacement="top"
                  sx={{ textAlign: "center" }}
                />
              </Grid>
            </Grid>
            {isCurrentRole && (
              <Alert
                severity="info"
                sx={{
                  mt: 3,
                  borderRadius: 2,
                }}
              >
                This role is marked as current.
              </Alert>
            )}
          </FormSubSection>

          <FormSubSection title="Description & Impact" icon={DescriptionIcon}>
            <TextField
              name="description"
              fullWidth // Description is often optional for volunteer roles
              label="Description"
              multiline
              rows={4}
              value={formData.description || ""}
              onChange={handleChange}
              placeholder="Describe your responsibilities, contributions, and the impact of your volunteer work..."
              helperText="Focus on what you did and achieved."
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
              disabled={isLoading}
            />
          </FormSubSection>

          <FormSubSection
            title="Key Contributions / Highlights"
            icon={EmojiEventsIcon}
            tooltip="Add specific achievements or notable contributions during your volunteer work."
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

export default VolunteerExperienceItemForm;
