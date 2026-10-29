"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import DescriptionIcon from "@mui/icons-material/Description";
import WorkIcon from "@mui/icons-material/Work";
import BusinessIcon from "@mui/icons-material/Business";
import LinkIcon from "@mui/icons-material/Link";
import SystemMessage from "./SystemMessage";

const DESCRIPTION_TRUNCATION_LENGTH = 200;

export interface ActiveContextData {
  cvId?: string | null;
  cvName?: string | null;
  templateId?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  jobDescription?: string | null;
  jobPostUrl?: string | null;
}

export interface ActiveContextMessageProps {
  context: ActiveContextData;
  previousContext?: ActiveContextData | null;
  timestamp?: string | Date;
  showTimestamp?: boolean;
}

const ActiveContextMessage: React.FC<ActiveContextMessageProps> = ({
  context,
  previousContext,
  timestamp,
  showTimestamp = true,
}) => {
  const theme = useTheme();

  // Check if we have any context to display
  const hasContext =
    context.cvId ||
    context.cvName ||
    context.templateId ||
    context.jobTitle ||
    context.companyName ||
    context.jobDescription ||
    context.jobPostUrl;

  if (!hasContext) {
    return null;
  }

  // Determine label based on whether there was previous context
  // If previousContext is null/undefined or has no fields, this is initial context
  const hasPreviousContext = previousContext && Object.keys(previousContext).some(
    key => previousContext[key as keyof ActiveContextData] != null
  );
  
  const label = hasPreviousContext ? "Context Changed" : "Context Added";

  return (
    <SystemMessage
      icon={<InfoOutlinedIcon sx={(theme) => ({ fontSize: theme.typography.body2.fontSize })} />}
      label={label}
      timestamp={timestamp}
      showTimestamp={showTimestamp}
      state="info"
      defaultExpanded={false}
      collapsible={true}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {(context.cvId || context.cvName) && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <DescriptionIcon
              sx={{
                fontSize: theme.typography.body1.fontSize,
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography variant="body2">
              <strong>CV:</strong> {context.cvName || context.cvId}
            </Typography>
          </Box>
        )}

        {context.jobTitle && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <WorkIcon
              sx={{
                fontSize: theme.typography.body1.fontSize,
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography variant="body2">
              <strong>Job Title:</strong> {context.jobTitle}
            </Typography>
          </Box>
        )}

        {context.companyName && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <BusinessIcon
              sx={{
                fontSize: theme.typography.body1.fontSize,
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography variant="body2">
              <strong>Company:</strong> {context.companyName}
            </Typography>
          </Box>
        )}

        {context.jobDescription && (
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <DescriptionIcon
              sx={{
                fontSize: theme.typography.body1.fontSize,
                color: theme.palette.text.secondary,
                flexShrink: 0,
                mt: 0.25,
              }}
            />
            <Typography variant="body2">
              <strong>Description:</strong>{" "}
              {context.jobDescription.length > DESCRIPTION_TRUNCATION_LENGTH
                ? `${context.jobDescription.substring(
                    0,
                    DESCRIPTION_TRUNCATION_LENGTH
                  )}...`
                : context.jobDescription}
            </Typography>
          </Box>
        )}

        {context.jobPostUrl && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <LinkIcon
              sx={{
                fontSize: theme.typography.body1.fontSize,
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography
              variant="caption"
              component="a"
              href={context.jobPostUrl}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                fontSize: theme.typography.body2.fontSize,
                color: theme.palette.primary.main,
                textDecoration: "none",
                "&:hover": {
                  textDecoration: "underline",
                },
              }}
            >
              View Job Post →
            </Typography>
          </Box>
        )}
      </Box>
    </SystemMessage>
  );
};

export default ActiveContextMessage;
