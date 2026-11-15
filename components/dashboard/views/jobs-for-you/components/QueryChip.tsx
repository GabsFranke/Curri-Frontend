"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Chip, Tooltip } from "@mui/material";
import type { ChipProps } from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CancelIcon from "@mui/icons-material/Cancel";

export interface QueryChipProps extends Pick<ChipProps, "size" | "disabled" | "sx"> {
  query: string;
  /** The query came from AI: a small sparkle titled "Suggested by AI". */
  fromAi?: boolean;
  /** Why the AI suggested it: the chip's tooltip and accessible description (focus shows it too). */
  reason?: string | null;
  /** Shows the "Remove <query>" button. */
  onRemove?: () => void;
  chipRef?: React.Ref<HTMLDivElement>;
}

/**
 * A search query as a neutral outlined chip (A5), the same everywhere (search
 * bar, first visit, saved searches); AI suggestions keep a small sparkle in
 * the secondary text colour. A chip with a `reason` shows it in a tooltip
 * that the keyboard reaches too (the chip takes focus) and screen readers
 * hear as its description.
 */
export default function QueryChip({ query, fromAi = false, reason, onRemove, chipRef, size, disabled, sx }: QueryChipProps) {
  const t = useTranslations("jobsForYou");
  const chip = (
    <Chip
      ref={chipRef}
      label={query}
      variant="outlined"
      size={size}
      disabled={disabled}
      icon={fromAi ? <AutoAwesomeIcon titleAccess={t("queryChip.suggestedByAi")} /> : undefined}
      onDelete={onRemove}
      deleteIcon={onRemove ? <CancelIcon titleAccess={t("queryChip.remove", { query })} /> : undefined}
      // A removable chip is focusable already; one with only a reason becomes so, for its tooltip.
      tabIndex={reason && !onRemove ? 0 : undefined}
      sx={[
        (theme) => ({
          maxWidth: "100%",
          "& .MuiChip-icon": { color: "text.secondary", fontSize: theme.typography.body1.fontSize },
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
  return reason ? (
    <Tooltip title={reason} describeChild arrow>
      {chip}
    </Tooltip>
  ) : (
    chip
  );
}
