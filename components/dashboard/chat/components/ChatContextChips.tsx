"use client";

import React, { useState } from "react";
import { Box, IconButton, Collapse, Typography, Tooltip } from "@mui/material";
import {
  Close as CloseIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Description as DescriptionIcon,
  Work as WorkIcon,
  Palette as PaletteIcon,
  Person as PersonIcon,
  ShortText as ShortTextIcon,
} from "@mui/icons-material";
import { useChatContextStore, type ChatContextItem } from "@/store/chatContextStore";
import ChatContextDetails from "./ChatContextDetails";

const DESCRIPTION_TRUNCATION_LENGTH = 100;

/** The icon of a context type, sized to the chip's text. */
const getContextIcon = (type: ChatContextItem["type"]) => {
  switch (type) {
    case "job":
      return <WorkIcon fontSize="inherit" />;
    case "template":
      return <PaletteIcon fontSize="inherit" />;
    case "profile":
      return <PersonIcon fontSize="inherit" />;
    case "line":
      return <ShortTextIcon fontSize="inherit" />;
    default:
      return <DescriptionIcon fontSize="inherit" />;
  }
};

/** What the chip calls each context type. */
const TYPE_LABELS: Record<ChatContextItem["type"], string> = {
  cv: "CV",
  job: "Job",
  template: "Template",
  profile: "Profile",
  line: "CV line",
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
  const [expanded, setExpanded] = useState(false);

  const activeContext = useChatContextStore((state) => state.activeContext);
  const clearActiveContext = useChatContextStore(
    (state) => state.clearActiveContext
  );

  if (!activeContext) {
    return null;
  }

  return (
    <Box aria-label="Chat context" role="group" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
        <Box
          data-testid="chat-context-chip"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.75,
            height: 26,
            pl: 1,
            pr: 0.25,
            minWidth: 0,
            maxWidth: "100%",
            borderRadius: 999,
            border: 1,
            borderColor: "primary.line",
            bgcolor: "primary.soft",
            color: "text.primary",
          }}
        >
          <Typography variant="caption" component="em" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontStyle: "normal", color: "primary.text", flexShrink: 0 }}>
            {getContextIcon(activeContext.type)}
            {TYPE_LABELS[activeContext.type]}
          </Typography>
          <Typography variant="caption" component="b" noWrap sx={{ fontWeight: 500, minWidth: 0, maxWidth: compact ? 120 : 220 }}>
            {activeContext.label}
          </Typography>
          <IconButton
            size="small"
            aria-label={`Remove ${activeContext.label} from chat context`}
            onClick={clearActiveContext}
            sx={{ width: 20, height: 20, color: "text.secondary", "&:hover": { color: "text.primary" } }}
          >
            <CloseIcon fontSize="inherit" />
          </IconButton>
        </Box>

        <Tooltip title={expanded ? "Hide details" : "Show details"}>
          <IconButton
            size="small"
            aria-label={expanded ? "Hide context details" : "Show context details"}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            sx={{ width: 26, height: 26, color: "text.secondary" }}
          >
            {expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Box>

      <Collapse in={expanded}>
        <Box
          sx={(theme) => ({
            px: 1.5,
            py: 1.25,
            maxHeight: 300,
            overflowY: "auto",
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.md}px`,
            bgcolor: "background.paper",
          })}
        >
          <ChatContextDetails item={activeContext} truncationLength={DESCRIPTION_TRUNCATION_LENGTH} />
        </Box>
      </Collapse>
    </Box>
  );
};

export default ChatContextChips;
