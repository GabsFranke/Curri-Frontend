"use client";

import React from "react";
import { Box, ButtonBase, IconButton } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";

const focusRingSx = {
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 1 },
} as const;

const ellipsisSx = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

export interface FilterPillProps {
  label: string;
  onRemove: () => void;
  /** Makes the label a button (e.g. open the filter's category). */
  onClick?: () => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * An active filter value: a rounded pill with its label and its own "Remove
 * <label>" button, so both are separate keyboard and screen reader controls.
 */
export default function FilterPill({ label, onRemove, onClick, disabled = false, sx }: FilterPillProps) {
  return (
    <Box
      component="span"
      sx={[
        (theme) => ({
          display: "inline-flex",
          alignItems: "center",
          maxWidth: "100%",
          minWidth: 0,
          pl: 1.25,
          pr: 0.25,
          py: 0.25,
          borderRadius: 999,
          border: 1,
          borderColor: alpha(theme.palette.primary.main, 0.35),
          bgcolor: alpha(theme.palette.primary.main, 0.08),
          color: "primary.main",
          typography: "body2",
          fontSize: 13,
          fontWeight: 500,
          lineHeight: 1.5,
          opacity: disabled ? 0.6 : 1,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {onClick ? (
        <ButtonBase
          onClick={onClick}
          disabled={disabled}
          sx={{ font: "inherit", color: "inherit", borderRadius: 999, minWidth: 0, ...focusRingSx }}
        >
          <Box component="span" sx={ellipsisSx}>
            {label}
          </Box>
        </ButtonBase>
      ) : (
        <Box component="span" sx={ellipsisSx}>
          {label}
        </Box>
      )}
      <IconButton
        size="small"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remove ${label}`}
        sx={{ ml: 0.25, p: 0.25, color: "inherit", flexShrink: 0 }}
      >
        <CloseIcon sx={{ fontSize: 14 }} />
      </IconButton>
    </Box>
  );
}

/** Small count badge (filter counts in the Filters button and the dialog's nav). */
export function CountBadge({ count, strong = false }: { count: number; strong?: boolean }) {
  return (
    <Box
      component="span"
      sx={(theme) => ({
        minWidth: 20,
        height: 20,
        px: 0.75,
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontSize: 11,
        fontWeight: 700,
        lineHeight: 1,
        bgcolor: strong ? "primary.main" : alpha(theme.palette.primary.main, 0.14),
        color: strong ? "primary.contrastText" : "primary.main",
      })}
    >
      {count}
    </Box>
  );
}
