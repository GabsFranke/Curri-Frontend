"use client";

import React from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { SvgIconProps } from "@mui/material/SvgIcon";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";

export interface EmptyStateProps {
  icon?: React.ComponentType<SvgIconProps>; // Optional: if not provided, no icon shown
  title: string;
  subtitle?: string;
  action?: {
    label: string;
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
    icon?: React.ComponentType<SvgIconProps>; // Optional custom icon for the button
  };
  sx?: object;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon: IconComponent,
  title,
  subtitle,
  action,
  sx = {},
}) => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        textAlign: "center",
        py: { xs: theme.spacing(4), md: theme.spacing(6) },
        px: theme.spacing(2),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        ...sx,
      }}
    >
      {IconComponent && (
        <IconComponent
          sx={{
            fontSize: { xs: 40, md: 48 }, // Responsive icon size
            color: "text.secondary",
            mb: theme.spacing(2),
          }}
        />
      )}
      <Typography
        variant="h6"
        component="p"
        color="text.primary"
        sx={{
          mb: subtitle || action ? theme.spacing(1) : 0,
          fontWeight: theme.typography.fontWeightMedium,
        }}
      >
        {title}
      </Typography>
      {subtitle && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            mb: action ? theme.spacing(3) : 0,
            maxWidth: "450px",
          }}
        >
          {subtitle}
        </Typography>
      )}
      {action && (
        <Button
          variant="contained"
          startIcon={action.icon ? <action.icon /> : <AddCircleOutlineIcon />}
          onClick={action.onClick}
          sx={{
            mt: theme.spacing(2),
            borderRadius: theme.shape.borderRadius,
            px: theme.spacing(3),
            py: theme.spacing(1),
          }}
        >
          {action.label}
        </Button>
      )}
    </Box>
  );
};

export default EmptyState;
