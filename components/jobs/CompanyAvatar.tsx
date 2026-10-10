"use client";

import React from "react";
import { Avatar } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";

export interface CompanyAvatarProps {
  /** Company name (`JobListing.company`); '' shows a building icon. */
  name: string;
  /** Diameter in px, defaults to 48. */
  size?: number;
  sx?: SxProps<Theme>;
}

/** Palette colours an avatar can take; the company name picks one. */
const AVATAR_COLORS = ["primary", "info", "success", "secondary"] as const;

/** The first letter (or digit) of the company name's first two words, e.g. "AR" for "Acme Robotics". */
export function companyInitials(name: string): string {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase();
}

/** The same colour for the same company, wherever it shows. */
function avatarColor(name: string): (typeof AVATAR_COLORS)[number] {
  let hash = 0;
  for (const char of name.trim().toLocaleLowerCase()) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

/**
 * The company's initials on a tinted circle (no external logos). Decorative:
 * the company name is always written next to it.
 */
export default function CompanyAvatar({ name, size = 48, sx }: CompanyAvatarProps) {
  const color = avatarColor(name);
  const initials = companyInitials(name);

  return (
    <Avatar
      aria-hidden
      data-color={color}
      sx={[
        (theme) => ({
          width: size,
          height: size,
          fontSize: size * 0.36,
          fontWeight: 600,
          letterSpacing: "0.02em",
          bgcolor: alpha(theme.palette[color].main, theme.palette.mode === "dark" ? 0.2 : 0.14),
          color: theme.palette.mode === "dark" ? theme.palette[color].light : theme.palette[color].dark,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {initials || <BusinessOutlinedIcon fontSize="small" />}
    </Avatar>
  );
}
