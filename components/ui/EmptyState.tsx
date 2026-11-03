"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  /** One sentence: what goes here and why it is empty. */
  description: string;
  /** The one thing to do next. */
  action?: { label: string; onClick?: () => void; href?: string };
  /** Extra styles for the box, e.g. an entrance animation. */
  sx?: SxProps<Theme>;
}

/** What a list or panel shows when it has nothing yet: icon, title, one sentence, one action. */
export default function EmptyState({ icon, title, description, action, sx }: EmptyStateProps) {
  return (
    <Box
      sx={[
        {
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 1,
          py: 6,
          px: 2,
          mx: "auto",
          maxWidth: "26rem",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 48,
          height: 48,
          display: "grid",
          placeItems: "center",
          mb: 1,
          borderRadius: `${theme.tokens.radius.lg}px`,
          bgcolor: theme.palette.primary.soft,
          color: theme.palette.primary.text,
        })}
      >
        {icon}
      </Box>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {description}
      </Typography>
      {action && (
        <Button variant="outlined" onClick={action.onClick} href={action.href} sx={{ mt: 1.5 }}>
          {action.label}
        </Button>
      )}
    </Box>
  );
}
