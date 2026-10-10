"use client";

import React from "react";
import { Chip } from "@mui/material";
import type { ChipProps } from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CancelIcon from "@mui/icons-material/Cancel";

export const AI_QUERY_TITLE = "Suggested by AI";

export interface QueryChipProps extends Pick<ChipProps, "size" | "disabled" | "sx"> {
  query: string;
  /** The query came from AI: a small sparkle titled "Suggested by AI". */
  fromAi?: boolean;
  /** Shows the "Remove <query>" button. */
  onRemove?: () => void;
  chipRef?: React.Ref<HTMLDivElement>;
}

/**
 * A search query as a neutral outlined chip (A5), the same everywhere (search
 * bar, first visit, saved searches); AI suggestions keep a small sparkle in
 * the secondary text colour.
 */
export default function QueryChip({ query, fromAi = false, onRemove, chipRef, size, disabled, sx }: QueryChipProps) {
  return (
    <Chip
      ref={chipRef}
      label={query}
      variant="outlined"
      size={size}
      disabled={disabled}
      icon={fromAi ? <AutoAwesomeIcon titleAccess={AI_QUERY_TITLE} /> : undefined}
      onDelete={onRemove}
      deleteIcon={onRemove ? <CancelIcon titleAccess={`Remove ${query}`} /> : undefined}
      sx={[
        { maxWidth: "100%", "& .MuiChip-icon": { color: "text.secondary", fontSize: 16 } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}
