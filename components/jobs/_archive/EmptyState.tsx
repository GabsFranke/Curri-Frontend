"use client";

import React from "react";
import NextLink from "next/link";
import { Box, Button, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";

export interface EmptyStateAction {
  label: string;
  /** Called on click (dashboard). */
  onClick?: () => void;
  /** Internal route; renders the CTA as a Next.js link (public board). */
  href?: string;
}

export interface EmptyStateProps {
  /** Decorative icon, defaults to a briefcase. */
  icon?: React.ReactNode;
  title: string;
  message?: React.ReactNode;
  /** Optional call to action rendered as a contained button. */
  action?: EmptyStateAction;
  /** Extra content below the action. */
  children?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/** Centered empty or no-results state, announced politely to screen readers. */
export default function EmptyState({
  icon,
  title,
  message,
  action,
  children,
  sx,
}: EmptyStateProps) {
  return (
    <Box
      role="status"
      sx={[
        {
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          py: { xs: 5, sm: 8 },
          px: 3,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 80,
          height: 80,
          borderRadius: "50%",
          bgcolor: "action.hover",
          color: "text.secondary",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          mb: 2,
          "& svg": { fontSize: theme.typography.h1.fontSize },
        })}
      >
        {icon ?? <WorkOutlineIcon />}
      </Box>
      <Typography variant="h6" component="h2" gutterBottom sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {message && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480 }}>
          {message}
        </Typography>
      )}
      {action &&
        (action.href ? (
          <Button
            component={NextLink}
            href={action.href}
            variant="contained"
            onClick={action.onClick}
            sx={{ mt: 3 }}
          >
            {action.label}
          </Button>
        ) : (
          <Button variant="contained" onClick={action.onClick} sx={{ mt: 3 }}>
            {action.label}
          </Button>
        ))}
      {children && <Box sx={{ mt: 2 }}>{children}</Box>}
    </Box>
  );
}
