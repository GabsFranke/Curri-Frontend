"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export interface SettingsSectionProps {
  /** The section's id; its title is `${id}-title`. */
  id: string;
  title: string;
  /** One sentence under the title. */
  description?: ReactNode;
  /** Controls on the right of the title, e.g. a refresh button. */
  actions?: ReactNode;
  children: ReactNode;
}

/** A panel of the Settings and Billing pages: a title, one sentence and its controls. */
export default function SettingsSection({ id, title, description, actions, children }: SettingsSectionProps) {
  const titleId = `${id}-title`;
  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={titleId}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 2,
        p: { xs: 2, sm: 2.5 },
        minWidth: 0,
        borderRadius: `${theme.tokens.radius.lg}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
      })}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography id={titleId} variant="h6" component="h2">
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {description}
            </Typography>
          )}
        </Box>
        {actions}
      </Box>
      {children}
    </Box>
  );
}

export interface InlineConfirmProps {
  /** The question it asks, as its accessible name: "Cancel Subscription?". */
  label: string;
  /** What will happen. */
  children: ReactNode;
  /** The action, then the way out. */
  actions: ReactNode;
  /** A destructive action gets the error tint. */
  tone?: "default" | "error";
}

/** A confirmation in place of a dialog: what will happen, then the action and the way out. */
export function InlineConfirm({ label, children, actions, tone = "default" }: InlineConfirmProps) {
  return (
    <Box
      role="group"
      aria-label={label}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        p: 2,
        minWidth: 0,
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: tone === "error" ? theme.palette.error.line : "divider",
        bgcolor: tone === "error" ? theme.palette.error.soft : "background.default",
      })}
    >
      {children}
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>{actions}</Box>
    </Box>
  );
}

export interface SettingRowProps {
  title: ReactNode;
  description?: ReactNode;
  /** The row's control on the right: a switch or a button. */
  control?: ReactNode;
  /** What opens under the row, such as an inline confirmation. */
  children?: ReactNode;
}

/** One setting inside a section: its name and one sentence on the left, its control on the right. */
export function SettingRow({ title, description, control, children }: SettingRowProps) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        py: 2,
        borderTop: 1,
        borderColor: "divider",
        "&:first-of-type": { borderTop: 0, pt: 0 },
        "&:last-of-type": { pb: 0 },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box sx={{ minWidth: 0, flex: "1 1 16rem" }}>
          <Typography variant="body2" component="h3" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {description}
            </Typography>
          )}
        </Box>
        {control && <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>{control}</Box>}
      </Box>
      {children}
    </Box>
  );
}
