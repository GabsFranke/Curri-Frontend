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

export interface InitialContextData {
  cvId?: string | null;
  cvName?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  jobDescription?: string | null;
  jobPostUrl?: string | null;
}

export interface InitialContextMessageProps {
  context: InitialContextData;
  timestamp?: string | Date;
  showTimestamp?: boolean;
}

const InitialContextMessage: React.FC<InitialContextMessageProps> = ({
  context,
  timestamp,
  showTimestamp = true,
}) => {
  const theme = useTheme();

  // Check if we have any context to display
  const hasContext =
    context.cvName ||
    context.jobTitle ||
    context.companyName ||
    context.jobDescription ||
    context.jobPostUrl;

  if (!hasContext) {
    return null;
  }

  return (
    <SystemMessage
      icon={<InfoOutlinedIcon sx={{ fontSize: "0.875rem" }} />}
      label="Session Started with Context"
      timestamp={timestamp}
      showTimestamp={showTimestamp}
      state="info"
      defaultExpanded={false}
      collapsible={true}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {context.cvName && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <DescriptionIcon
              sx={{
                fontSize: "1rem",
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography variant="caption" sx={{ fontSize: "0.8125rem" }}>
              <strong>CV:</strong> {context.cvName}
            </Typography>
          </Box>
        )}

        {context.jobTitle && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <WorkIcon
              sx={{
                fontSize: "1rem",
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography variant="caption" sx={{ fontSize: "0.8125rem" }}>
              <strong>Job Title:</strong> {context.jobTitle}
            </Typography>
          </Box>
        )}

        {context.companyName && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <BusinessIcon
              sx={{
                fontSize: "1rem",
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            />
            <Typography variant="caption" sx={{ fontSize: "0.8125rem" }}>
              <strong>Company:</strong> {context.companyName}
            </Typography>
          </Box>
        )}

        {context.jobDescription && (
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <DescriptionIcon
              sx={{
                fontSize: "1rem",
                color: theme.palette.text.secondary,
                flexShrink: 0,
                mt: 0.25,
              }}
            />
            <Typography variant="caption" sx={{ fontSize: "0.8125rem" }}>
              <strong>Description:</strong>{" "}
              {context.jobDescription.length > DESCRIPTION_TRUNCATION_LENGTH
                ? `${context.jobDescription.substring(0, DESCRIPTION_TRUNCATION_LENGTH)}...`
                : context.jobDescription}
            </Typography>
          </Box>
        )}

        {context.jobPostUrl && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <LinkIcon
              sx={{
                fontSize: "1rem",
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
                fontSize: "0.8125rem",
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

export default InitialContextMessage;
