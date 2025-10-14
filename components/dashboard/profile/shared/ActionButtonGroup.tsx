"use client";

import React from "react";
import { useTheme } from "@mui/material/styles";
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
  const theme = useTheme();
  return (
    <Box
      className="action-buttons"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        transition: "all 0.2s ease-in-out",
        ...sx,
      }}
    >
      {actions.map((action) => (
        <Tooltip title={action.label} key={action.id}>
          <IconButton
            size={action.size || size}
            color={action.color || "default"}
            onClick={(e) => {
              e.stopPropagation();
              action.onClick();
            }}
            disabled={action.disabled}
            sx={{
              backgroundColor: "background.paper",
              boxShadow: theme.shadows[1],
              transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
              "&:hover": {
                backgroundColor:
                  action.color === "primary"
                    ? theme.palette.primary.main
                    : action.color === "secondary"
                    ? theme.palette.secondary.main
                    : action.color === "error"
                    ? theme.palette.error.main
                    : action.color === "info"
                    ? theme.palette.info.main
                    : action.color === "success"
                    ? theme.palette.success.main
                    : action.color === "warning"
                    ? theme.palette.warning.main
                    : theme.palette.primary.main,
                color:
                  action.color === "primary"
                    ? theme.palette.primary.contrastText
                    : action.color === "secondary"
                    ? theme.palette.secondary.contrastText
                    : action.color === "error"
                    ? theme.palette.error.contrastText
                    : action.color === "info"
                    ? theme.palette.info.contrastText
                    : action.color === "success"
                    ? theme.palette.success.contrastText
                    : action.color === "warning"
                    ? theme.palette.warning.contrastText
                    : theme.palette.primary.contrastText,
                transform: "scale(1.1)",
              },
            }}
          >
            <action.icon fontSize="small" />
          </IconButton>
        </Tooltip>
      ))}
    </Box>
  );
};

export default ActionButtonGroup;
