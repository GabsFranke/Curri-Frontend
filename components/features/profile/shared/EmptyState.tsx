"use client";

import React from "react";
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
  return (
    <Box
      sx={{
        textAlign: "center",
        py: { xs: 4, md: 6 }, // Responsive padding
        px: 2,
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
            mb: 2,
          }}
        />
      )}
      <Typography
        variant="h6"
        component="p" // Use <p> for semantic correctness if it's not a true heading
        color="text.primary" // Changed from secondary for better emphasis on title
        sx={{ mb: subtitle || action ? 1 : 0, fontWeight: 500 }}
      >
        {title}
      </Typography>
      {subtitle && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mb: action ? 3 : 0, maxWidth: "450px" }} // Limit width for readability
        >
          {subtitle}
        </Typography>
      )}
      {action && (
        <Button
          variant="contained"
          startIcon={action.icon ? <action.icon /> : <AddCircleOutlineIcon />}
          onClick={action.onClick}
          sx={{ mt: 2, borderRadius: 2, px: 3, py: 1 }} // Style consistency
        >
          {action.label}
        </Button>
      )}
    </Box>
  );
};

export default EmptyState;
