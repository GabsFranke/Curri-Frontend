"use client";

import React, { useState } from "react";
import {
  Box,
  Chip,
  IconButton,
  Collapse,
  Typography,
  Paper,
  Tooltip,
  useTheme,
  alpha,
} from "@mui/material";
import {
  Close as CloseIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Description as DescriptionIcon,
  Work as WorkIcon,
  Palette as PaletteIcon,
  Person as PersonIcon,
} from "@mui/icons-material";
import { useChatContextStore } from "@/store/chatContextStore";

const DESCRIPTION_TRUNCATION_LENGTH = 100;

/**
 * Get icon for context type
 */
const getContextIcon = (type: string) => {
  switch (type) {
    case "cv":
      return <DescriptionIcon sx={{ fontSize: 14 }} />;
    case "job":
      return <WorkIcon sx={{ fontSize: 14 }} />;
    case "template":
      return <PaletteIcon sx={{ fontSize: 14 }} />;
    case "profile":
      return <PersonIcon sx={{ fontSize: 14 }} />;
    default:
      return <DescriptionIcon sx={{ fontSize: 14 }} />;
  }
};

/**
 * Get color for context type
 */
const getContextColor = (
  type: string
): "primary" | "secondary" | "success" | "warning" | "info" => {
  switch (type) {
    case "cv":
      return "primary";
    case "job":
      return "success";
    case "template":
      return "secondary";
    case "profile":
      return "info";
    default:
      return "primary";
  }
};

interface ChatContextChipsProps {
  compact?: boolean;
}

/**
 * ChatContextChips Component
 *
 * Displays pending chat context as chips with expandable details.
 * Designed to be placed above the chat input field.
 *
 * Features:
 * - Compact view: Shows context items as chips
 * - Expanded view: Shows full details of each context item
 * - Individual removal: Remove specific context items
 * - Clear all: Remove all pending context at once
 */
const ChatContextChips: React.FC<ChatContextChipsProps> = ({
  compact = false,
}) => {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  const pendingContext = useChatContextStore((state) => state.pendingContext);
  const removeFromContext = useChatContextStore(
    (state) => state.removeFromContext
  );
  const clearPendingContext = useChatContextStore(
    (state) => state.clearPendingContext
  );

  if (pendingContext.length === 0) {
    return null;
  }

  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: 2,
        border: `1px solid ${theme.palette.divider}`,
        backgroundColor: alpha(theme.palette.primary.main, 0.04),
        overflow: "hidden",
      }}
    >
      {/* Compact Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: 1.5,
          py: 1,
          minHeight: 40,
        }}
      >
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            color: theme.palette.text.secondary,
            fontSize: "0.7rem",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            flexShrink: 0,
          }}
        >
          Context ({pendingContext.length})
        </Typography>

        {/* Context Chips */}
        <Box
          sx={{
            display: "flex",
            gap: 0.5,
            flexWrap: "wrap",
            flex: 1,
            minWidth: 0,
          }}
        >
          {pendingContext.map((item) => (
            <Chip
              key={item.id}
              icon={getContextIcon(item.type)}
              label={item.label}
              size="small"
              color={getContextColor(item.type)}
              variant="outlined"
              onDelete={() => removeFromContext(item.id)}
              deleteIcon={
                <CloseIcon
                  sx={{
                    fontSize: 14,
                    "&:hover": {
                      color: theme.palette.error.main,
                    },
                  }}
                />
              }
              sx={{
                height: 24,
                fontSize: "0.75rem",
                maxWidth: compact ? 120 : 200,
                "& .MuiChip-label": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                },
              }}
            />
          ))}
        </Box>

        {/* Action Buttons */}
        <Box sx={{ display: "flex", gap: 0.5, flexShrink: 0 }}>
          <Tooltip title={expanded ? "Show less" : "Show details"}>
            <IconButton
              size="small"
              onClick={() => setExpanded(!expanded)}
              sx={{
                width: 28,
                height: 28,
                color: theme.palette.text.secondary,
              }}
            >
              {expanded ? (
                <ExpandLessIcon sx={{ fontSize: 18 }} />
              ) : (
                <ExpandMoreIcon sx={{ fontSize: 18 }} />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="Clear all context">
            <IconButton
              size="small"
              onClick={clearPendingContext}
              sx={{
                width: 28,
                height: 28,
                color: theme.palette.text.secondary,
                "&:hover": {
                  color: theme.palette.error.main,
                  backgroundColor: alpha(theme.palette.error.main, 0.1),
                },
              }}
            >
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Expanded Details */}
      <Collapse in={expanded}>
        <Box
          sx={{
            borderTop: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.paper,
            maxHeight: 300,
            overflowY: "auto",
          }}
        >
          {pendingContext.map((item, index) => (
            <Box
              key={item.id}
              sx={{
                px: 2,
                py: 1.5,
                borderBottom:
                  index < pendingContext.length - 1
                    ? `1px solid ${theme.palette.divider}`
                    : "none",
              }}
            >
              {/* Item Header */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 1,
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Chip
                    icon={getContextIcon(item.type)}
                    label={item.type}
                    size="small"
                    color={getContextColor(item.type)}
                    sx={{ height: 20, fontSize: "0.7rem" }}
                  />
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 600, fontSize: "0.85rem" }}
                  >
                    {item.label}
                  </Typography>
                </Box>
                <Tooltip title="Remove from context">
                  <IconButton
                    size="small"
                    onClick={() => removeFromContext(item.id)}
                    sx={{
                      width: 24,
                      height: 24,
                      color: theme.palette.text.secondary,
                      "&:hover": {
                        color: theme.palette.error.main,
                      },
                    }}
                  >
                    <CloseIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              </Box>

              {/* Item Details */}
              <Box sx={{ pl: 0.5 }}>
                {item.type === "cv" && (
                  <>
                    {item.data.cvName && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>CV:</strong> {item.data.cvName as string}
                      </Typography>
                    )}
                    {item.data.jobTitle && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>Job Title:</strong>{" "}
                        {item.data.jobTitle as string}
                      </Typography>
                    )}
                    {item.data.companyName && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>Company:</strong>{" "}
                        {item.data.companyName as string}
                      </Typography>
                    )}
                    {item.data.jobDescription && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>Description:</strong>{" "}
                        {(item.data.jobDescription as string).length >
                        DESCRIPTION_TRUNCATION_LENGTH
                          ? `${(item.data.jobDescription as string).substring(
                              0,
                              DESCRIPTION_TRUNCATION_LENGTH
                            )}...`
                          : (item.data.jobDescription as string)}
                      </Typography>
                    )}
                    {item.data.jobPostUrl && (
                      <Typography
                        variant="caption"
                        component="a"
                        href={item.data.jobPostUrl as string}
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
                  </>
                )}

                {item.type === "job" && (
                  <>
                    {item.data.jobTitle && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>Job Title:</strong>{" "}
                        {item.data.jobTitle as string}
                      </Typography>
                    )}
                    {item.data.companyName && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>Company:</strong>{" "}
                        {item.data.companyName as string}
                      </Typography>
                    )}
                    {item.data.jobDescription && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.5, color: theme.palette.text.secondary }}
                      >
                        <strong>Description:</strong>{" "}
                        {(item.data.jobDescription as string).length >
                        DESCRIPTION_TRUNCATION_LENGTH
                          ? `${(item.data.jobDescription as string).substring(
                              0,
                              DESCRIPTION_TRUNCATION_LENGTH
                            )}...`
                          : (item.data.jobDescription as string)}
                      </Typography>
                    )}
                    {item.data.jobPostUrl && (
                      <Typography
                        variant="caption"
                        component="a"
                        href={item.data.jobPostUrl as string}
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
                  </>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      </Collapse>
    </Paper>
  );
};

export default ChatContextChips;
