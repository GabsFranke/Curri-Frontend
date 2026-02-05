"use client";

import React from "react";
import {
  IconButton,
  Tooltip,
} from "@mui/material";
import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from "@mui/icons-material";

// ==================== TYPES ====================

export interface VisibilityToggleProps {
  visible: boolean;
  onToggle: () => void;
  disabled?: boolean;
  tooltipVisible?: string;
  tooltipHidden?: string;
  size?: "small" | "medium" | "large";
}

// ==================== MAIN COMPONENT ====================

const VisibilityToggle: React.FC<VisibilityToggleProps> = React.memo(({
  visible,
  onToggle,
  disabled = false,
  tooltipVisible = "Hide",
  tooltipHidden = "Show",
  size = "small",
}) => {
  const tooltip = visible ? tooltipVisible : tooltipHidden;

  return (
    <Tooltip title={tooltip}>
      <span>
        <IconButton
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          disabled={disabled}
          size={size}
          color={visible ? "default" : "warning"}
          aria-label={tooltip}
        >
          {visible ? <VisibilityIcon fontSize={size} /> : <VisibilityOffIcon fontSize={size} />}
        </IconButton>
      </span>
    </Tooltip>
  );
});

VisibilityToggle.displayName = "VisibilityToggle";

export default VisibilityToggle;
