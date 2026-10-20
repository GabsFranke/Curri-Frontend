"use client";

import React, { useId, useState } from "react";
import {
  Box,
  Button,
  Card,
  Chip,
  Collapse,
  IconButton,
  Link as MuiLink,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import {
  EditOutlined as EditIcon,
  DeleteOutline as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  OpenInNew as OpenInNewIcon,
  PersonOutline as PersonIcon,
  EventOutlined as EventIcon,
  FlagOutlined as FlagIcon,
} from "@mui/icons-material";
import type { CvApplication } from "@/lib/api/cv";
import { format, differenceInDays } from "date-fns";
import { ApplicationStatuses, ApplicationPriorities } from "./types";

/** A visible ring on keyboard focus, for the page's buttons. */
export const focusRingSx = {
  "&.Mui-focusVisible": {
    outline: "2px solid",
    outlineColor: "primary.main",
    outlineOffset: 2,
  },
} as const;

type StatusColor = "warning" | "success" | "info" | "error" | "default";

// Status colors - Applied=yellow, Interviewing=green, Offer=blue, Rejected=red, Withdrawn=gray, Accepted=green
const getStatusColor = (status: string): StatusColor => {
  switch (status) {
    case ApplicationStatuses.APPLIED:
      return "warning";
    case ApplicationStatuses.INTERVIEWING:
      return "success";
    case ApplicationStatuses.OFFER:
      return "info";
    case ApplicationStatuses.REJECTED:
      return "error";
    case ApplicationStatuses.WITHDRAWN:
      return "default";
    case ApplicationStatuses.ACCEPTED:
      return "success";
    default:
      return "default";
  }
};

const STATUS_LABELS: Record<string, string> = {
  [ApplicationStatuses.APPLIED]: "Applied",
  [ApplicationStatuses.INTERVIEWING]: "Interviewing",
  [ApplicationStatuses.OFFER]: "Offer received",
  [ApplicationStatuses.REJECTED]: "Rejected",
  [ApplicationStatuses.WITHDRAWN]: "Withdrawn",
  [ApplicationStatuses.ACCEPTED]: "Accepted",
};

const PRIORITY_LABELS: Record<string, string> = {
  [ApplicationPriorities.HIGH]: "High priority",
  [ApplicationPriorities.MEDIUM]: "Medium priority",
  [ApplicationPriorities.LOW]: "Low priority",
};

/** A soft chip: the status colour as text on a light tint of it. */
const statusChipSx = (color: StatusColor) => (theme: Theme) =>
  color === "default"
    ? { bgcolor: theme.palette.action.selected, color: theme.palette.text.secondary }
    : {
        bgcolor: alpha(theme.palette[color].main, 0.14),
        color:
          theme.palette.mode === "dark"
            ? theme.palette[color].light
            : theme.palette[color].dark,
      };

/** One item of the card's links row: a small icon and its text. */
const factSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  minWidth: 0,
  overflowWrap: "anywhere",
  "& .MuiSvgIcon-root": { fontSize: 16, flexShrink: 0 },
} as const;

interface ApplicationCardProps {
  application: CvApplication;
  onEdit: (application: CvApplication) => void;
  onDelete: (application: CvApplication) => void;
}

/**
 * ApplicationCard Component
 *
 * One application, in the style of the Jobs For You cards: the company as
 * the title, its status as a soft chip, the job title and the date applied
 * under it, then the posting, source, contact, follow-up and priority when
 * known, and the notes behind a disclosure.
 */
const ApplicationCard: React.FC<ApplicationCardProps> = ({
  application,
  onEdit,
  onDelete,
}) => {
  const [notesExpanded, setNotesExpanded] = useState(false);
  const titleId = useId();
  const notesId = useId();

  // Calculate follow-up date status
  const getFollowUpStatus = (followUpDate?: Date | null) => {
    if (!followUpDate) return null;

    const date = new Date(followUpDate);
    const daysUntil = differenceInDays(date, new Date());
    const isOverdue = daysUntil < 0;

    return {
      daysUntil: Math.abs(daysUntil),
      isOverdue,
      text: isOverdue
        ? `overdue by ${Math.abs(daysUntil)} day${
            Math.abs(daysUntil) !== 1 ? "s" : ""
          }`
        : `in ${daysUntil} day${daysUntil !== 1 ? "s" : ""}`,
    };
  };

  const followUpStatus = getFollowUpStatus(application.follow_up_date);
  const statusColor = getStatusColor(application.status);
  const meta = [
    application.job_title,
    `Applied ${format(new Date(application.application_date), "MMM d, yyyy")}`,
  ].filter(Boolean);
  const hasFacts = Boolean(
    application.application_url ||
      application.source ||
      application.contact_person ||
      (application.follow_up_date && followUpStatus) ||
      application.priority
  );

  return (
    <Card
      variant="outlined"
      component="article"
      aria-labelledby={titleId}
      sx={{
        mb: 2,
        p: 2,
        display: "flex",
        flexDirection: "column",
        gap: 1.25,
        transition: "border-color 0.2s ease, box-shadow 0.2s ease",
        "&:hover": { borderColor: "primary.main", boxShadow: 2 },
      }}
    >
      {/* Company, status and the card's actions */}
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            id={titleId}
            component="h3"
            variant="subtitle1"
            sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}
          >
            {application.company_name}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ overflowWrap: "anywhere" }}
          >
            {meta.join(" · ")}
          </Typography>
        </Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            flexShrink: 0,
          }}
        >
          <Chip
            size="small"
            label={STATUS_LABELS[application.status] ?? application.status}
            sx={[statusChipSx(statusColor), { fontWeight: 600 }]}
          />
          <Tooltip title="Edit application">
            <IconButton
              size="small"
              aria-label="Edit application"
              onClick={() => onEdit(application)}
              sx={{ color: "text.secondary", ...focusRingSx }}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete application">
            <IconButton
              size="small"
              aria-label="Delete application"
              onClick={() => onDelete(application)}
              sx={{
                color: "text.secondary",
                "&:hover": { color: "error.main" },
                ...focusRingSx,
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Posting, source, contact, follow-up and priority, when known */}
      {hasFacts && (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            columnGap: 2,
            rowGap: 0.5,
          }}
        >
          {application.application_url && (
            <MuiLink
              href={application.application_url}
              target="_blank"
              rel="noopener noreferrer"
              variant="body2"
              underline="hover"
              sx={[factSx, focusRingSx]}
            >
              <OpenInNewIcon />
              View posting
            </MuiLink>
          )}
          {application.source && (
            <Typography variant="body2" color="text.secondary" sx={factSx}>
              Source: {application.source}
            </Typography>
          )}
          {application.contact_person && (
            <Typography variant="body2" color="text.secondary" sx={factSx}>
              <PersonIcon />
              {application.contact_person}
            </Typography>
          )}
          {application.follow_up_date && followUpStatus && (
            <Typography
              variant="body2"
              color={followUpStatus.isOverdue ? "error.main" : "text.secondary"}
              sx={factSx}
            >
              <EventIcon />
              Follow-up{" "}
              {format(new Date(application.follow_up_date), "MMM d, yyyy")} (
              {followUpStatus.text})
            </Typography>
          )}
          {application.priority && (
            <Typography variant="body2" color="text.secondary" sx={factSx}>
              <FlagIcon />
              {PRIORITY_LABELS[application.priority] ??
                `${application.priority} priority`}
            </Typography>
          )}
        </Box>
      )}

      {/* Notes behind a disclosure */}
      {application.notes && (
        <Box>
          <Button
            size="small"
            onClick={() => setNotesExpanded(!notesExpanded)}
            aria-expanded={notesExpanded}
            aria-controls={notesId}
            endIcon={
              <ExpandMoreIcon
                sx={{
                  transition: "transform 0.2s ease-in-out",
                  transform: notesExpanded ? "rotate(180deg)" : "none",
                }}
              />
            }
            sx={{ ml: -1, color: "text.secondary", ...focusRingSx }}
          >
            Notes
          </Button>
          <Collapse in={notesExpanded} timeout={300}>
            <Box
              id={notesId}
              sx={{ mt: 1, p: 1.5, bgcolor: "action.hover", borderRadius: 1 }}
            >
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
              >
                {application.notes}
              </Typography>
            </Box>
          </Collapse>
        </Box>
      )}
    </Card>
  );
};

export default ApplicationCard;
