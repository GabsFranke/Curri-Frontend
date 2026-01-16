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
import ChatContextDetails from "./ChatContextDetails";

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

  const activeContext = useChatContextStore((state) => state.activeContext);
  const clearActiveContext = useChatContextStore(
    (state) => state.clearActiveContext
  );

  if (!activeContext) {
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
          Context
        </Typography>

        {/* Context Chip */}
        <Box
          sx={{
            display: "flex",
            gap: 0.5,
            flexWrap: "wrap",
            flex: 1,
            minWidth: 0,
          }}
        >
          <Chip
            icon={getContextIcon(activeContext.type)}
            label={activeContext.label}
            size="small"
            onDelete={clearActiveContext}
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
              backgroundColor: theme.palette.primary.main + "20",
              border: `1px solid ${theme.palette.primary.main}`,
              "& .MuiChip-label": {
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              },
            }}
          />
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

          <Tooltip title="Clear context">
            <IconButton
              size="small"
              onClick={clearActiveContext}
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
          <Box
            sx={{
              px: 2,
              py: 1.5,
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
                  icon={getContextIcon(activeContext.type)}
                  label={activeContext.type}
                  size="small"
                  color={getContextColor(activeContext.type)}
                  sx={{ height: 20, fontSize: "0.7rem" }}
                />
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, fontSize: "0.85rem" }}
                >
                  {activeContext.label}
                </Typography>
              </Box>
              <Tooltip title="Remove from context">
                <IconButton
                  size="small"
                  onClick={clearActiveContext}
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
              <ChatContextDetails
                item={activeContext}
                truncationLength={DESCRIPTION_TRUNCATION_LENGTH}
              />
            </Box>
          </Box>
        </Box>
      </Collapse>
    </Paper>
  );
};

export default ChatContextChips;
