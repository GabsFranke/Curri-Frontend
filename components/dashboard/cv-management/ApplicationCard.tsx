"use client";

import React, { useState } from "react";
import {
  Box,
  Typography,
  Chip,
  IconButton,
  Link as MuiLink,
  Collapse,
  Paper,
} from "@mui/material";
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  OpenInNew as OpenInNewIcon,
  Person as PersonIcon,
  CalendarToday as CalendarIcon,
  Business as BusinessIcon,
} from "@mui/icons-material";
import { CvApplication } from "@/lib/apiClient";
import { format, differenceInDays, isPast } from "date-fns";
import { ApplicationStatuses, ApplicationPriorities } from "./types";

interface ApplicationCardProps {
  application: CvApplication;
  onEdit: (application: CvApplication) => void;
  onDelete: (application: CvApplication) => void;
}

const ApplicationCard: React.FC<ApplicationCardProps> = ({
  application,
  onEdit,
  onDelete,
}) => {
  const [notesExpanded, setNotesExpanded] = useState(false);

  // Status badge colors - Applied=yellow, Interviewing=green, Offer=blue, Rejected=red, Withdrawn=gray, Accepted=green
  const getStatusColor = (
    status: string
  ): "warning" | "success" | "info" | "error" | "default" => {
    switch (status) {
      case ApplicationStatuses.APPLIED:
        return "warning"; // Yellow
      case ApplicationStatuses.INTERVIEWING:
        return "success"; // Green
      case ApplicationStatuses.OFFER:
        return "info"; // Blue
      case ApplicationStatuses.REJECTED:
        return "error"; // Red
      case ApplicationStatuses.WITHDRAWN:
        return "default"; // Gray
      case ApplicationStatuses.ACCEPTED:
        return "success"; // Green
      default:
        return "default";
    }
  };

  // Priority badge colors - HIGH=red, MEDIUM=yellow, LOW=gray
  const getPriorityColor = (
    priority?: string | null
  ): "error" | "warning" | "default" => {
    if (!priority) return "default";
    switch (priority) {
      case ApplicationPriorities.HIGH:
        return "error"; // Red
      case ApplicationPriorities.MEDIUM:
        return "warning"; // Yellow
      case ApplicationPriorities.LOW:
        return "default"; // Gray
      default:
        return "default";
    }
  };

  // Calculate follow-up date status
  const getFollowUpStatus = (followUpDate?: Date | null) => {
    if (!followUpDate) return null;

    const date = new Date(followUpDate);
    const daysUntil = differenceInDays(date, new Date());
    const isOverdue = isPast(date) && daysUntil < 0;

    return {
      daysUntil: Math.abs(daysUntil),
      isOverdue,
      text: isOverdue
        ? `Overdue by ${Math.abs(daysUntil)} day${
            Math.abs(daysUntil) !== 1 ? "s" : ""
          }`
        : `In ${daysUntil} day${daysUntil !== 1 ? "s" : ""}`,
    };
  };

  const followUpStatus = getFollowUpStatus(application.follow_up_date);

  return (
    <Paper
      elevation={1}
      sx={{
        p: 2,
        mb: 2,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        "&:hover": {
          boxShadow: 3,
          transform: "translateY(-2px)",
          borderColor: "primary.light",
        },
      }}
    >
      {/* Header: Company and Job Title */}
      <Box sx={{ display: "flex", alignItems: "flex-start", mb: 2 }}>
        <BusinessIcon sx={{ mr: 1, mt: 0.5, color: "text.secondary" }} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5 }}>
            {application.company_name}
          </Typography>
          {application.job_title && (
            <Typography variant="body2" color="text.secondary">
              {application.job_title}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: "flex", gap: 0.5 }}>
          <IconButton
            size="small"
            onClick={() => onEdit(application)}
            sx={{ color: "primary.main" }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            onClick={() => onDelete(application)}
            sx={{ color: "error.main" }}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      {/* Status and Priority Badges */}
      <Box sx={{ display: "flex", gap: 1, mb: 2, flexWrap: "wrap" }}>
        <Chip
          label={application.status}
          color={getStatusColor(application.status)}
          size="small"
          sx={{
            fontWeight: 600,
            fontSize: "0.75rem",
          }}
        />
        {application.priority && (
          <Chip
            label={`${application.priority} Priority`}
            color={getPriorityColor(application.priority)}
            size="small"
            sx={{
              fontWeight: 600,
              fontSize: "0.75rem",
            }}
          />
        )}
      </Box>

      {/* Dates */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <CalendarIcon sx={{ fontSize: 16, mr: 1, color: "text.secondary" }} />
          <Typography variant="body2" color="text.secondary">
            Applied:{" "}
            {format(new Date(application.application_date), "MMM dd, yyyy")}
          </Typography>
        </Box>
        {application.follow_up_date && followUpStatus && (
          <Box sx={{ display: "flex", alignItems: "center" }}>
            <CalendarIcon
              sx={{ fontSize: 16, mr: 1, color: "text.secondary" }}
            />
            <Typography
              variant="body2"
              color={followUpStatus.isOverdue ? "error.main" : "text.secondary"}
            >
              Follow-up:{" "}
              {format(new Date(application.follow_up_date), "MMM dd, yyyy")} (
              {followUpStatus.text})
            </Typography>
          </Box>
        )}
      </Box>

      {/* Contact Person and Application URL */}
      {(application.contact_person || application.application_url) && (
        <Box sx={{ mb: 2 }}>
          {application.contact_person && (
            <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
              <PersonIcon
                sx={{ fontSize: 16, mr: 1, color: "text.secondary" }}
              />
              <Typography variant="body2" color="text.secondary">
                {application.contact_person}
              </Typography>
            </Box>
          )}
          {application.application_url && (
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <MuiLink
                href={application.application_url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  textDecoration: "none",
                  color: "primary.main",
                  "&:hover": { textDecoration: "underline" },
                }}
              >
                <OpenInNewIcon sx={{ fontSize: 16, mr: 0.5 }} />
                <Typography variant="body2">View Posting</Typography>
              </MuiLink>
            </Box>
          )}
        </Box>
      )}

      {/* Source */}
      {application.source && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Source: {application.source}
        </Typography>
      )}

      {/* Notes (Expandable/Collapsible) */}
      {application.notes && (
        <Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              cursor: "pointer",
              "&:hover": { bgcolor: "action.hover" },
              p: 0.5,
              borderRadius: 1,
              mb: notesExpanded ? 1 : 0,
              transition: "all 0.2s ease-in-out",
            }}
            onClick={() => setNotesExpanded(!notesExpanded)}
          >
            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
              Notes
            </Typography>
            <IconButton
              size="small"
              sx={{
                transition: "transform 0.3s ease-in-out",
                transform: notesExpanded ? "rotate(180deg)" : "rotate(0deg)",
              }}
            >
              <ExpandMoreIcon />
            </IconButton>
          </Box>
          <Collapse in={notesExpanded} timeout={300}>
            <Box
              sx={{
                p: 1.5,
                bgcolor: "background.default",
                borderRadius: 1,
                border: 1,
                borderColor: "divider",
                animation: notesExpanded ? "fadeIn 0.3s ease-in-out" : "none",
                "@keyframes fadeIn": {
                  from: {
                    opacity: 0,
                  },
                  to: {
                    opacity: 1,
                  },
                },
              }}
            >
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ whiteSpace: "pre-wrap" }}
              >
                {application.notes}
              </Typography>
            </Box>
          </Collapse>
        </Box>
      )}
    </Paper>
  );
};

export default ApplicationCard;
