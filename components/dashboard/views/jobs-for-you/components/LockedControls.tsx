"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Box, Button, IconButton, Tab, Tooltip } from "@mui/material";
import type { ButtonProps, IconButtonProps, TabProps, TooltipProps } from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import { useJobsAccess, type LockedFeature } from "../context/JobsAccessContext";
import { lockedTooltip } from "./lockedFeatures";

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
        <LockIcon sx={(theme) => ({ fontSize: theme.typography.caption.fontSize })} />
      </Box>
    </Box>
  );
}

/**
 * The tooltip of a locked control (`lockedTooltip`), on hover and keyboard
 * focus. It describes the control, whose name stays its own, and takes no
 * pointer events, so it never covers a click.
 */
export function LockedTooltip({ feature, children }: { feature: LockedFeature; children: TooltipProps["children"] }) {
  const t = useTranslations("jobsForYou");
  return (
    <Tooltip title={lockedTooltip(feature, t)} describeChild disableInteractive>
      {children}
    </Tooltip>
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
    <LockedTooltip feature={feature}>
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
    </LockedTooltip>
  );
}

export interface LockedIconButtonProps extends Omit<IconButtonProps, "onClick" | "children" | "aria-label"> {
  feature: LockedFeature;
  /** Its name, as the button it stands for has it (e.g. "Save job"); the tooltip is the feature's. */
  label: string;
  icon: React.ReactNode;
}

/** The icon button of a feature a visitor cannot use yet: its icon locked, it opens the sign-up prompt. */
export function LockedIconButton({ feature, label, icon, size = "small", ...iconButtonProps }: LockedIconButtonProps) {
  const { requestAccess } = useJobsAccess();
  return (
    <LockedTooltip feature={feature}>
      <IconButton
        {...iconButtonProps}
        size={size}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => requestAccess(feature)}
      >
        <LockedIcon>{icon}</LockedIcon>
      </IconButton>
    </LockedTooltip>
  );
}

export interface LockedTabProps extends Omit<TabProps, "icon" | "iconPosition"> {
  feature: LockedFeature;
}

/**
 * The tab of a feature a visitor cannot open: a lock after its label, and
 * its tooltip. Its press reaches the tabs' `onChange`, which opens the
 * sign-up prompt instead of the tab. A child of `Tabs`, which passes it the
 * props of a tab.
 */
export function LockedTab({ feature, ...tabProps }: LockedTabProps) {
  return (
    <LockedTooltip feature={feature}>
      <Tab
        {...tabProps}
        aria-haspopup="dialog"
        icon={<LockIcon aria-hidden fontSize="inherit" />}
        iconPosition="end"
      />
    </LockedTooltip>
  );
}
