"use client";

import React, { memo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Collapse from "@mui/material/Collapse";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { useTheme } from "@mui/material/styles";

const DESCRIPTION_TRUNCATION_LENGTH = 150;

interface ChatContextDisplayProps {
  cvName: string | null;
  jobTitle: string | null;
  companyName: string | null;
  jobDescription: string | null;
  jobPostUrl: string | null;
  onClear: () => void;
}

const ChatContextDisplay = memo<ChatContextDisplayProps>(
  ({
    cvName,
    jobTitle,
    companyName,
    jobDescription,
    jobPostUrl,
    onClear,
  }) => {
    const theme = useTheme();
    const [expanded, setExpanded] = useState(false);

    // Don't render if no context is available
    const hasContext = !!(cvName || jobTitle || companyName || jobDescription || jobPostUrl);
    if (!hasContext) {
      return null;
    }

    // Build compact summary text
    const summaryParts: string[] = [];
    if (cvName) summaryParts.push(cvName);
    if (jobTitle) summaryParts.push(jobTitle);
    if (companyName) summaryParts.push(`@ ${companyName}`);
    const summary = summaryParts.join(" • ");

    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        {/* Compact header - always visible */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            px: 1,
            py: 0.5,
            minHeight: "32px",
          }}
        >
          <Tooltip title="Active chat context - this information is being sent to the Agent">
            <InfoOutlinedIcon 
              sx={{ 
                fontSize: "16px", 
                color: theme.palette.warning.main,
                flexShrink: 0,
              }} 
            />
          </Tooltip>
          
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: theme.palette.text.primary,
              flexShrink: 0,
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            Context:
          </Typography>

          <Typography
            variant="body2"
            sx={{
              flexGrow: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: "0.8rem",
              color: theme.palette.text.secondary,
              minWidth: 0,
            }}
          >
            {summary}
          </Typography>

          <Tooltip title={expanded ? "Show less" : "Show more"}>
            <IconButton
              size="small"
              onClick={() => setExpanded(!expanded)}
              sx={{ 
                p: 0.25,
                flexShrink: 0,
              }}
            >
              {expanded ? (
                <ExpandLessIcon sx={{ fontSize: "18px" }} />
              ) : (
                <ExpandMoreIcon sx={{ fontSize: "18px" }} />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="Clear context">
            <IconButton
              size="small"
              onClick={onClear}
              sx={{ 
                p: 0.25,
                flexShrink: 0,
                color: theme.palette.text.secondary,
                "&:hover": {
                  color: theme.palette.error.main,
                },
              }}
            >
              <CloseIcon sx={{ fontSize: "18px" }} />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Expanded details */}
        <Collapse in={expanded}>
          <Box
            sx={{
              px: 1.5,
              py: 1,
              borderTop: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
            }}
          >
            {cvName && (
              <Typography variant="caption" display="block" sx={{ mb: 0.5 }}>
                <strong>CV:</strong> {cvName}
              </Typography>
            )}
            {jobTitle && (
              <Typography variant="caption" display="block" sx={{ mb: 0.5 }}>
                <strong>Job Title:</strong> {jobTitle}
              </Typography>
            )}
            {companyName && (
              <Typography variant="caption" display="block" sx={{ mb: 0.5 }}>
                <strong>Company:</strong> {companyName}
              </Typography>
            )}
            {jobDescription && (
              <Typography variant="caption" display="block" sx={{ mb: 0.5 }}>
                <strong>Description:</strong>{" "}
                {jobDescription.length > DESCRIPTION_TRUNCATION_LENGTH
                  ? `${jobDescription.substring(0, DESCRIPTION_TRUNCATION_LENGTH)}...`
                  : jobDescription}
              </Typography>
            )}
            {jobPostUrl && (
              <Typography
                variant="caption"
                component="a"
                href={jobPostUrl}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  display: "block",
                  color: theme.palette.primary.main,
                  textDecoration: "none",
                  "&:hover": {
                    textDecoration: "underline",
                  },
                }}
              >
                View Job Post →
              </Typography>
            )}
          </Box>
        </Collapse>
      </Box>
    );
  }
);

ChatContextDisplay.displayName = "ChatContextDisplay";

export default ChatContextDisplay;
