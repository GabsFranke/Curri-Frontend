"use client";

import React from "react";
import { Box, Button, IconButton, Tooltip } from "@mui/material";
import type { ButtonProps, IconButtonProps } from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import { useJobsAccess, type LockedFeature } from "../context/JobsAccessContext";

/**
 * A control's own icon with a small lock on its corner: the feature needs
 * an account. It keeps the icon's size, so a locked button keeps the size of
 * the one it stands for.
 */
export function LockedIcon({ children }: { children: React.ReactNode }) {
  return (
    <Box component="span" sx={{ position: "relative", display: "inline-flex" }}>
      {children}
      <Box
        component="span"
        aria-hidden
        sx={{
          position: "absolute",
          right: -5,
          bottom: -4,
          display: "inline-flex",
          p: "1px",
          borderRadius: "50%",
          bgcolor: "background.paper",
          color: "text.secondary",
        }}
      >
        <LockIcon sx={{ fontSize: 10 }} />
      </Box>
    </Box>
  );
}

export interface LockedButtonProps extends Omit<ButtonProps, "onClick" | "startIcon" | "href"> {
  feature: LockedFeature;
  /** The icon of the button it stands for; it gets the lock. */
  icon: React.ReactNode;
}

/**
 * The button of a feature a visitor cannot use yet: the same button, its
 * icon locked, that opens the sign-up prompt naming `feature`.
 */
export function LockedButton({ feature, icon, children, sx, ...buttonProps }: LockedButtonProps) {
  const { requestAccess } = useJobsAccess();
  return (
    <Button
      {...buttonProps}
      // The icon takes the size the button gives its start icon, as it does unlocked.
      sx={[{ "& .MuiButton-startIcon > span > svg": { fontSize: "inherit" } }, ...(Array.isArray(sx) ? sx : [sx])]}
      startIcon={<LockedIcon>{icon}</LockedIcon>}
      aria-haspopup="dialog"
      onClick={() => requestAccess(feature)}
    >
      {children}
    </Button>
  );
}

export interface LockedIconButtonProps extends Omit<IconButtonProps, "onClick" | "children" | "aria-label"> {
  feature: LockedFeature;
  /** Its name and tooltip, as the button it stands for has them (e.g. "Save job"). */
  label: string;
  icon: React.ReactNode;
}

/** The icon button of a feature a visitor cannot use yet: its icon locked, it opens the sign-up prompt. */
export function LockedIconButton({ feature, label, icon, size = "small", ...iconButtonProps }: LockedIconButtonProps) {
  const { requestAccess } = useJobsAccess();
  return (
    <Tooltip title={label}>
      <IconButton
        {...iconButtonProps}
        size={size}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => requestAccess(feature)}
      >
        <LockedIcon>{icon}</LockedIcon>
      </IconButton>
    </Tooltip>
  );
}
