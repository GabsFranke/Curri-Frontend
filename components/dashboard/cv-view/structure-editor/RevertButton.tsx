"use client";

import React from "react";
import {
  Button,
  IconButton,
  Tooltip,
} from "@mui/material";
import {
  RestoreFromTrash as RestoreIcon,
} from "@mui/icons-material";

// ==================== TYPES ====================

export interface RevertButtonProps {
  onRevert: () => void;
  disabled?: boolean;
  label?: string;
  tooltip?: string;
  variant?: "icon" | "button";
  size?: "small" | "medium" | "large";
  color?: "inherit" | "primary" | "secondary" | "error" | "info" | "success" | "warning";
}

// ==================== MAIN COMPONENT ====================

const RevertButton: React.FC<RevertButtonProps> = React.memo(({
  onRevert,
  disabled = false,
  label = "Revert",
  tooltip = "Revert to profile data",
  variant = "icon",
  size = "small",
  color = "warning",
}) => {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onRevert();
  };

  if (variant === "icon") {
    return (
      <Tooltip title={tooltip}>
        <span>
          <IconButton
            onClick={handleClick}
            disabled={disabled}
            size={size}
            color={color}
            aria-label={tooltip}
          >
            <RestoreIcon fontSize={size} />
          </IconButton>
        </span>
      </Tooltip>
    );
  }

  return (
    <Tooltip title={tooltip}>
      <span>
        <Button
          onClick={handleClick}
          disabled={disabled}
          size={size}
          color={color}
          startIcon={<RestoreIcon />}
          variant="outlined"
          aria-label={tooltip}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );
});

RevertButton.displayName = "RevertButton";

export default RevertButton;
