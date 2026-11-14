"use client";

import React, { useState } from "react";
import { Box, TextField, MenuItem } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import type { CreateCvApplicationDto } from "@/lib/api/cv";
import {
  ApplicationStatus,
  ApplicationPriority,
  ApplicationStatuses,
  ApplicationPriorities,
} from "./types";
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
} from "../applications/applicationStatus";

interface ApplicationFormProps {
  /** Id of the form element: the host's submit button names it (`form`), e.g. in a panel's footer. */
  id: string;
  /** The fields once they are valid; the host saves them. */
  onSubmit: (data: CreateCvApplicationDto) => void;
  initialData?: {
    job_title?: string;
    company_name?: string;
    application_url?: string;
  };
  /** More fields, full width after status and priority (e.g. the CV it was sent with). */
  children?: React.ReactNode;
}

// User-friendly labels for priority values
const priorityLabels: Record<ApplicationPriority, string> = {
  [ApplicationPriorities.HIGH]: "High priority",
  [ApplicationPriorities.MEDIUM]: "Medium priority",
  [ApplicationPriorities.LOW]: "Low priority",
};

const priorityOptions: ApplicationPriority[] = [
  ApplicationPriorities.HIGH,
  ApplicationPriorities.MEDIUM,
  ApplicationPriorities.LOW,
];

/**
 * ApplicationForm Component
 *
 * The fields of a new application, as a form without a frame or buttons:
 * the host (the Applications drawer's Add application panel) gives it a
 * title and its Cancel and submit buttons, which submit it through `id`.
 * Company and date applied are required; a posting link must be a full URL.
 */
const ApplicationForm: React.FC<ApplicationFormProps> = ({
  id,
  onSubmit,
  initialData,
  children,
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

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.company_name.trim()) {
      newErrors.company_name = "Company name is required";
    }

    if (!formData.application_date) {
      newErrors.application_date = "Application date is required";
    } else if (!formData.application_date.isValid()) {
      newErrors.application_date = "Enter a valid date";
    }

    if (formData.follow_up_date && !formData.follow_up_date.isValid()) {
      newErrors.follow_up_date = "Enter a valid date";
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    onSubmit({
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
    });
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      {/* Two columns of related fields; one on a phone. */}
      <Box
        component="form"
        id={id}
        noValidate
        onSubmit={handleSubmit}
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 2,
        }}
      >
        {/* Company Name (Required) */}
        <TextField
          fullWidth
          required
          name="company_name"
          label="Company"
          value={formData.company_name}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          error={!!errors.company_name}
          helperText={errors.company_name}
        />

        {/* Job Title */}
        <TextField
          fullWidth
          name="job_title"
          label="Job title"
          value={formData.job_title}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
        />

        {/* Application Date (Required) and Follow-up Date */}
        <DatePicker
          label="Applied on"
          value={formData.application_date}
          onChange={(date) =>
            setFormData({
              ...formData,
              application_date: date ? (dayjs.isDayjs(date) ? date : dayjs(date)) : dayjs(),
            })
          }
          slotProps={{
            textField: {
              fullWidth: true,
              required: true,
              error: !!errors.application_date,
              helperText: errors.application_date,
            },
          }}
        />

        <DatePicker
          label="Follow up on"
          value={formData.follow_up_date}
          onChange={(date) =>
            setFormData({
              ...formData,
              follow_up_date: date ? (dayjs.isDayjs(date) ? date : dayjs(date)) : null,
            })
          }
          slotProps={{
            textField: { fullWidth: true, error: !!errors.follow_up_date, helperText: errors.follow_up_date },
          }}
        />

        {/* Status and Priority */}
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
          {APPLICATION_STATUS_ORDER.map((option) => (
            <MenuItem key={option} value={option}>
              {APPLICATION_STATUS_LABELS[option]}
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

        {children && <Box sx={{ gridColumn: "1 / -1" }}>{children}</Box>}

        {/* Source */}
        <TextField
          fullWidth
          name="source"
          label="Source"
          placeholder="e.g., LinkedIn, Referral"
          value={formData.source}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
        />

        {/* Contact Person */}
        <TextField
          fullWidth
          name="contact_person"
          label="Contact person"
          placeholder="Recruiter or hiring manager"
          value={formData.contact_person}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
        />

        {/* Application URL */}
        <TextField
          fullWidth
          name="application_url"
          label="Posting link"
          placeholder="https://..."
          value={formData.application_url}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          error={!!errors.application_url}
          helperText={errors.application_url}
          sx={{ gridColumn: "1 / -1" }}
        />

        {/* Notes */}
        <TextField
          fullWidth
          multiline
          rows={3}
          name="notes"
          label="Notes"
          placeholder="Additional notes about this application..."
          value={formData.notes}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          sx={{ gridColumn: "1 / -1" }}
        />
      </Box>
    </LocalizationProvider>
  );
};

export default ApplicationForm;
