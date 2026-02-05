"use client";

import React from "react";
import {
  Chip,
  Tooltip,
  Box,
  Typography,
} from "@mui/material";
import {
  Build as BuildIcon,
  Person as PersonIcon,
  SmartToy as SmartToyIcon,
} from "@mui/icons-material";
import { formatDistanceToNow } from "date-fns";

// ==================== TYPES ====================

export interface OverrideMetadata {
  created_by: "agent" | "user";
  created_at: string;
  agent_type?: string;
}

export interface OverrideIndicatorProps {
  metadata?: OverrideMetadata;
  size?: "small" | "medium";
  variant?: "outlined" | "filled";
}

// ==================== MAIN COMPONENT ====================

const OverrideIndicator: React.FC<OverrideIndicatorProps> = React.memo(({
  metadata,
  size = "small",
  variant = "outlined",
}) => {
  if (!metadata) {
    return null;
  }

  const isAgent = metadata.created_by === "agent";
  const icon = isAgent ? <SmartToyIcon /> : <PersonIcon />;
  const label = isAgent ? "Agent Override" : "User Override";
  
  // Format the creation date
  const createdAt = metadata.created_at ? new Date(metadata.created_at) : null;
  const timeAgo = createdAt ? formatDistanceToNow(createdAt, { addSuffix: true }) : "";

  const tooltipContent = (
    <Box>
      <Typography variant="caption" fontWeight="bold">
        {label}
      </Typography>
      {timeAgo && (
        <Typography variant="caption" display="block">
          Created {timeAgo}
        </Typography>
      )}
      {metadata.agent_type && (
        <Typography variant="caption" display="block">
          Agent: {metadata.agent_type}
        </Typography>
      )}
    </Box>
  );

  return (
    <Tooltip title={tooltipContent} arrow>
      <Chip
        icon={icon}
        label="Override"
        size={size}
        color="warning"
        variant={variant}
        sx={{ 
          height: size === "small" ? 20 : 24,
          cursor: "help",
        }}
      />
    </Tooltip>
  );
});

OverrideIndicator.displayName = "OverrideIndicator";

export default OverrideIndicator;
