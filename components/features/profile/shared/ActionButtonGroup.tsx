"use client";

import React from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { SvgIconProps } from "@mui/material/SvgIcon";

export interface ActionButton {
  id: string;
  label: string;
  icon: React.ElementType<SvgIconProps>;
  onClick: () => void;
  color?:
    | "inherit"
    | "primary"
    | "secondary"
    | "error"
    | "info"
    | "success"
    | "warning";
  disabled?: boolean;
  size?: "small" | "medium" | "large";
}

export interface ActionButtonGroupProps {
  actions: ActionButton[];
  size?: "small" | "medium" | "large";
  sx?: object;
}

const ActionButtonGroup: React.FC<ActionButtonGroupProps> = ({
  actions,
  size = "small",
  sx = {},
}) => {
  return (
    <Box
      className="action-buttons"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        opacity: 0.6, // Default opacity, can be overridden by parent hover
        transform: "translateX(8px)", // Default transform, can be overridden by parent hover
        transition: "all 0.2s ease-in-out",
        ...sx,
      }}
    >
      {actions.map((action) => (
        <Tooltip title={action.label} key={action.id}>
          <span>
            {" "}
            {/* Span needed for disabled Tooltip compatibility */}
            <IconButton
              size={action.size || size}
              color={action.color || "default"}
              onClick={(e) => {
                e.stopPropagation(); // Prevent click event from bubbling up
                action.onClick();
              }}
              disabled={action.disabled}
              sx={{
                backgroundColor: "background.paper", // Default, can be themed
                boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                "&:hover": {
                  backgroundColor: `${action.color || "primary"}.main`,
                  color: `${action.color || "primary"}.contrastText`,
                  transform: "scale(1.1)",
                },
              }}
            >
              <action.icon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      ))}
    </Box>
  );
};

export default ActionButtonGroup;
