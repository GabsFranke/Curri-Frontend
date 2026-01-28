"use client";

import React, { useState, useEffect } from "react";
import {
  Box,
  TextField,
  Button,
  MenuItem,
  Paper,
  Typography,
} from "@mui/material";
import { keyframes } from "@mui/system";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import type {
  CvApplication,
  CreateCvApplicationDto,
  UpdateCvApplicationDto,
} from "@/lib/api/cv";
import {
  ApplicationStatus,
  ApplicationPriority,
  ApplicationStatuses,
  ApplicationPriorities,
} from "./types";

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

interface ApplicationFormProps {
  application?: CvApplication | null;
  onSubmit: (
    data: CreateCvApplicationDto | UpdateCvApplicationDto
  ) => Promise<void>;
  onCancel: () => void;
  initialData?: {
    job_title?: string;
    company_name?: string;
    application_url?: string;
  };
}

// User-friendly labels for status values
const statusLabels: Record<ApplicationStatus, string> = {
  [ApplicationStatuses.APPLIED]: "Applied",
  [ApplicationStatuses.INTERVIEWING]: "Interviewing",
  [ApplicationStatuses.OFFER]: "Offer Received",
  [ApplicationStatuses.REJECTED]: "Rejected",
  [ApplicationStatuses.WITHDRAWN]: "Withdrawn",
  [ApplicationStatuses.ACCEPTED]: "Accepted",
};

// User-friendly labels for priority values
const priorityLabels: Record<ApplicationPriority, string> = {
  [ApplicationPriorities.HIGH]: "High Priority",
  [ApplicationPriorities.MEDIUM]: "Medium Priority",
  [ApplicationPriorities.LOW]: "Low Priority",
};

const statusOptions: ApplicationStatus[] = [
  ApplicationStatuses.APPLIED,
  ApplicationStatuses.INTERVIEWING,
  ApplicationStatuses.OFFER,
  ApplicationStatuses.REJECTED,
  ApplicationStatuses.WITHDRAWN,
  ApplicationStatuses.ACCEPTED,
];

const priorityOptions: ApplicationPriority[] = [
  ApplicationPriorities.HIGH,
  ApplicationPriorities.MEDIUM,
  ApplicationPriorities.LOW,
];

const ApplicationForm: React.FC<ApplicationFormProps> = ({
  application,
  onSubmit,
  onCancel,
  initialData,
}) => {
  const [formData, setFormData] = useState({
    company_name: initialData?.company_name || "",
    job_title: initialData?.job_title || "",
    application_date: dayjs(),
    status: ApplicationStatuses.APPLIED as ApplicationStatus,
    priority: ApplicationPriorities.MEDIUM as ApplicationPriority,
    source: "",
    application_url: initialData?.application_url || "",
    contact_person: "",
    follow_up_date: null as Dayjs | null,
    notes: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-populate form if editing
  useEffect(() => {
    if (application) {
      setFormData({
        company_name: application.company_name || "",
        job_title: application.job_title || "",
        application_date: application.application_date
          ? dayjs(application.application_date)
          : dayjs(),
        status:
          (application.status as ApplicationStatus) ||
          ApplicationStatuses.APPLIED,
        priority:
          (application.priority as ApplicationPriority) ||
          ApplicationPriorities.MEDIUM,
        source: application.source || "",
        application_url: application.application_url || "",
        contact_person: application.contact_person || "",
        follow_up_date: application.follow_up_date
          ? dayjs(application.follow_up_date)
          : null,
        notes: application.notes || "",
      });
    }
  }, [application]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.company_name.trim()) {
      newErrors.company_name = "Company name is required";
    }

    if (!formData.application_date) {
      newErrors.application_date = "Application date is required";
    }

    if (formData.application_url && !isValidUrl(formData.application_url)) {
      newErrors.application_url = "Please enter a valid URL";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const isValidUrl = (url: string): boolean => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInputBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value.trim() }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const submitData: CreateCvApplicationDto | UpdateCvApplicationDto = {
        company_name: formData.company_name,
        job_title: formData.job_title || undefined,
        application_date: formData.application_date.format("YYYY-MM-DD"),
        status: formData.status,
        priority: formData.priority,
        source: formData.source || undefined,
        application_url: formData.application_url || undefined,
        contact_person: formData.contact_person || undefined,
        follow_up_date: formData.follow_up_date
          ? formData.follow_up_date.format("YYYY-MM-DD")
          : undefined,
        notes: formData.notes || undefined,
      };

      await onSubmit(submitData);
    } catch (error) {
      console.error("Failed to submit application:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Paper
      elevation={3}
      sx={{
        mb: 2,
        border: 2,
        borderColor: "primary.main",
        borderRadius: 2,
        bgcolor: "background.paper",
        transition: "all 0.3s ease-in-out",
        animation: `${fadeIn} 0.3s ease-in-out`,
      }}
    >
      <Typography
        variant="h6"
        sx={{
          p: 3,
          pb: 2,
          fontWeight: 600,
          color: "text.primary",
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        {application ? "Edit Application" : "Add New Application"}
      </Typography>

      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{ px: 3, pb: 3 }}
        >
          {/* Company Name (Required) */}
          <TextField
            fullWidth
            required
            name="company_name"
            label="Company Name"
            value={formData.company_name}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            error={!!errors.company_name}
            helperText={errors.company_name}
            sx={{ mb: 2 }}
          />

          {/* Job Title */}
          <TextField
            fullWidth
            name="job_title"
            label="Job Title"
            value={formData.job_title}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            sx={{ mb: 2 }}
          />

          {/* Application Date (Required) */}
          <DatePicker
            label="Application Date *"
            value={formData.application_date}
            onChange={(date) =>
              setFormData({ 
                ...formData, 
                application_date: date ? (dayjs.isDayjs(date) ? date : dayjs(date)) : dayjs() 
              })
            }
            slotProps={{
              textField: {
                fullWidth: true,
                error: !!errors.application_date,
                helperText: errors.application_date,
                sx: { mb: 2 },
              },
            }}
          />

          {/* Status and Priority */}
          <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
            <TextField
              select
              fullWidth
              label="Status"
              value={formData.status}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  status: e.target.value as ApplicationStatus,
                })
              }
            >
              {statusOptions.map((option) => (
                <MenuItem key={option} value={option}>
                  {statusLabels[option]}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              fullWidth
              label="Priority"
              value={formData.priority}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  priority: e.target.value as ApplicationPriority,
                })
              }
            >
              {priorityOptions.map((option) => (
                <MenuItem key={option} value={option}>
                  {priorityLabels[option]}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          {/* Source */}
          <TextField
            fullWidth
            name="source"
            label="Source"
            placeholder="e.g., LinkedIn, Company Website, Referral"
            value={formData.source}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            sx={{ mb: 2 }}
          />

          {/* Application URL */}
          <TextField
            fullWidth
            name="application_url"
            label="Application URL"
            placeholder="https://..."
            value={formData.application_url}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            error={!!errors.application_url}
            helperText={errors.application_url}
            sx={{ mb: 2 }}
          />

          {/* Contact Person */}
          <TextField
            fullWidth
            name="contact_person"
            label="Contact Person"
            placeholder="Recruiter or hiring manager name"
            value={formData.contact_person}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            sx={{ mb: 2 }}
          />

          {/* Follow-up Date */}
          <DatePicker
            label="Follow-up Date"
            value={formData.follow_up_date}
            onChange={(date) =>
              setFormData({ 
                ...formData, 
                follow_up_date: date ? (dayjs.isDayjs(date) ? date : dayjs(date)) : null 
              })
            }
            slotProps={{
              textField: {
                fullWidth: true,
                sx: { mb: 2 },
              },
            }}
          />

          {/* Notes */}
          <TextField
            fullWidth
            multiline
            rows={4}
            name="notes"
            label="Notes"
            placeholder="Additional notes about this application..."
            value={formData.notes}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            sx={{ mb: 3 }}
          />

          {/* Action Buttons */}
          <Box sx={{ display: "flex", gap: 2, justifyContent: "flex-end" }}>
            <Button
              variant="outlined"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </Box>
        </Box>
      </LocalizationProvider>
    </Paper>
  );
};

export default ApplicationForm;
