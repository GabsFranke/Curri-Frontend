"use client";

import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { useTranslations } from "next-intl";

/** CV statuses, then application stages (the board's columns). */
export type EntityStatus =
  | "Draft"
  | "Ready"
  | "Finalized"
  | "Archived"
  | "Saved"
  | "Applied"
  | "Interviewing"
  | "Offer"
  | "Closed";

const STATUS_COLOR: Record<EntityStatus, (theme: Theme) => string> = {
  Draft: (theme) => theme.palette.warning.main,
  Ready: (theme) => theme.palette.info.main,
  Finalized: (theme) => theme.palette.success.main,
  Archived: (theme) => theme.palette.text.disabled,
  Saved: (theme) => theme.palette.text.disabled,
  Applied: (theme) => theme.palette.info.main,
  Interviewing: (theme) => theme.palette.success.main,
  Offer: (theme) => theme.palette.primary.main,
  Closed: (theme) => theme.palette.text.secondary,
};

export interface StatusDotProps {
  status: EntityStatus;
  /** Text after the dot; defaults to the status. Pass null for the dot alone (it keeps an accessible name). */
  label?: string | null;
}

/** A coloured dot and the status name, for card meta rows and lists. */
export default function StatusDot({ status, label }: StatusDotProps) {
  const t = useTranslations("common");
  const statusName = t(`ui.status.${status}`);
  const text = label === undefined ? statusName : label;
  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: "text.secondary", typography: "caption" }}
    >
      <Box
        component="span"
        role={text ? undefined : "img"}
        aria-label={text ? undefined : statusName}
        aria-hidden={text ? true : undefined}
        data-status={status}
        sx={(theme) => ({
          width: 7,
          height: 7,
          borderRadius: "50%",
          flex: "none",
          bgcolor: STATUS_COLOR[status](theme),
        })}
      />
      {text}
    </Box>
  );
}
