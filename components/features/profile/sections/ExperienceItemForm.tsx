"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Alert from "@mui/material/Alert";
import Divider from "@mui/material/Divider";
import Switch from "@mui/material/Switch";
import Tooltip from "@mui/material/Tooltip";
import InputAdornment from "@mui/material/InputAdornment";
import Fab from "@mui/material/Fab";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs, { Dayjs } from "dayjs";
import WorkIcon from "@mui/icons-material/Work";
import BusinessIcon from "@mui/icons-material/Business";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { ExperienceItem } from "@/store/profileSlices/types";
import { MetadataEditor } from "@/components/common/MetadataEditor";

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
  const [newHighlight, setNewHighlight] = useState("");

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

  const handleAddHighlight = () => {
    if (newHighlight.trim()) {
      setFormData((prev) => ({
        ...prev,
        highlights: [...(prev.highlights || []), newHighlight.trim()],
      }));
      setNewHighlight("");
    }
  };

  const handleHighlightKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddHighlight();
    }
  };

  const handleRemoveHighlight = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      highlights: prev.highlights?.filter((_, i) => i !== index) || [],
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

  return (
    <Box
      sx={{
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        maxHeight: "85vh",
        maxWidth: 900,
        overflowY: "auto",
        bgcolor: "#f8fafc",
        border: "2px solid #000",
        boxShadow: 24,
        p: 4,
      }}
    >
      {/* Header */}
      <Box sx={{ mb: 4, textAlign: "center" }}>
        <Typography
          variant="h4"
          component="h1"
          gutterBottom
          sx={{
            fontWeight: 600,
            color: "primary.main",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
          }}
        >
          <WorkIcon fontSize="large" />
          {initialData ? "Edit Work Experience" : "Add Work Experience"}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {initialData
            ? "Update your professional experience details"
            : "Add a new professional experience to your profile"}
        </Typography>
      </Box>

      <Card elevation={3} sx={{ borderRadius: 3, overflow: "visible" }}>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <Box component="form" onSubmit={handleSubmit} noValidate>
            {/* Position Details Section */}
            <Box sx={{ mb: 4 }}>
              <Typography
                variant="h6"
                sx={{
                  mb: 3,
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  color: "primary.main",
                  fontWeight: 600,
                }}
              >
                <BusinessIcon />
                Position Details
              </Typography>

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
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                      },
                    }}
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
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                      },
                    }}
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
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                      },
                    }}
                  />
                </Grid>
              </Grid>
            </Box>

            <Divider sx={{ my: 4 }} />

            {/* Employment Period Section */}
            <Box sx={{ mb: 4 }}>
              <Typography
                variant="h6"
                sx={{
                  mb: 3,
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  color: "primary.main",
                  fontWeight: 600,
                }}
              >
                <CalendarTodayIcon />
                Employment Period
              </Typography>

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
                        sx: {
                          "& .MuiOutlinedInput-root": {
                            borderRadius: 2,
                          },
                        },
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
                        sx: {
                          "& .MuiOutlinedInput-root": {
                            borderRadius: 2,
                          },
                        },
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
                  sx={{ mt: 3, borderRadius: 2 }}
                  icon={<InfoOutlinedIcon />}
                >
                  This position is marked as your current role
                </Alert>
              )}
            </Box>

            <Divider sx={{ my: 4 }} />

            {/* Description Section */}
            <Box sx={{ mb: 4 }}>
              <Typography
                variant="h6"
                sx={{
                  mb: 3,
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  color: "primary.main",
                  fontWeight: 600,
                }}
              >
                <DescriptionIcon />
                Key Responsibilities & Achievements
              </Typography>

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
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 2,
                  },
                }}
              />
            </Box>

            <Divider sx={{ my: 4 }} />

            {/* Highlights Section */}
            <Box sx={{ mb: 4 }}>
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3 }}
              >
                <EmojiEventsIcon color="primary" />
                <Typography
                  variant="h6"
                  sx={{ color: "primary.main", fontWeight: 600 }}
                >
                  Career Highlights
                </Typography>
                <Tooltip title="Add specific achievements, awards, or notable accomplishments">
                  <InfoOutlinedIcon fontSize="small" color="action" />
                </Tooltip>
              </Box>

              {/* Existing Highlights as Chips */}
              {formData.highlights && formData.highlights.length > 0 && (
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ mb: 3, flexWrap: "wrap", gap: 1 }}
                >
                  {formData.highlights.map((highlight, index) => (
                    <Chip
                      key={index}
                      label={highlight}
                      onDelete={() => handleRemoveHighlight(index)}
                      deleteIcon={<DeleteIcon />}
                      variant="outlined"
                      color="primary"
                      sx={{ borderRadius: 2 }}
                    />
                  ))}
                </Stack>
              )}

              {/* Add New Highlight */}
              <Box sx={{ display: "flex", gap: 2, alignItems: "flex-end" }}>
                <TextField
                  fullWidth
                  label="Add Career Highlight"
                  value={newHighlight}
                  onChange={(e) => setNewHighlight(e.target.value)}
                  onKeyPress={handleHighlightKeyPress}
                  variant="outlined"
                  placeholder="e.g., Led team of 5 developers, Increased performance by 40%"
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: 2,
                    },
                  }}
                />
                <Button
                  variant="contained"
                  onClick={handleAddHighlight}
                  disabled={!newHighlight.trim()}
                  startIcon={<AddIcon />}
                  sx={{
                    flexShrink: 0,
                    borderRadius: 2,
                    px: 3,
                    py: 1.5,
                  }}
                >
                  Add
                </Button>
              </Box>
            </Box>

            <Divider sx={{ my: 4 }} />

            {/* Metadata Section */}
            <MetadataEditor
              initialData={formData.metadata || {}}
              onDataChange={(newMetadata) => {
                setFormData((prev) => ({
                  ...prev,
                  metadata: newMetadata || {},
                }));
              }}
            />

            {/* Action Buttons */}
            <Box
              sx={{
                display: "flex",
                gap: 2,
                justifyContent: "flex-end",
                pt: 3,
                borderTop: 1,
                borderColor: "divider",
              }}
            >
              <Button
                onClick={onCancel}
                disabled={isLoading}
                variant="outlined"
                startIcon={<CancelIcon />}
                sx={{
                  borderRadius: 2,
                  px: 3,
                  py: 1.5,
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={isLoading}
                startIcon={
                  isLoading ? (
                    <CircularProgress size={20} color="inherit" />
                  ) : (
                    <SaveIcon />
                  )
                }
                sx={{
                  borderRadius: 2,
                  px: 3,
                  py: 1.5,
                  minWidth: 140,
                }}
              >
                {isLoading
                  ? "Saving..."
                  : initialData
                  ? "Save Changes"
                  : "Add Experience"}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Floating Action Button for Mobile */}
      <Fab
        color="primary"
        sx={{
          position: "fixed",
          bottom: 16,
          right: 16,
          display: { xs: "flex", md: "none" },
        }}
        onClick={handleSubmit}
        disabled={isLoading}
      >
        <SaveIcon />
      </Fab>
    </Box>
  );
};

export default ExperienceItemForm;
