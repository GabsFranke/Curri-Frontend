"use client";

import React from "react";
import { Chip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";

export type SkillBadgeVariant = "default" | "matched" | "missing";

export interface SkillBadgeProps {
  skill: string;
  /** `missing` renders an error-coloured chip with a minus icon, `matched` a success chip with a check. */
  variant?: SkillBadgeVariant;
  size?: "small" | "medium";
  sx?: SxProps<Theme>;
}

const VARIANT_PROPS = {
  default: { color: "default", icon: undefined, prefix: "" },
  matched: { color: "success", icon: <CheckCircleOutlineIcon />, prefix: "Matched skill: " },
  missing: { color: "error", icon: <RemoveCircleOutlineIcon />, prefix: "Missing skill: " },
} as const;

/** One skill as an outlined chip. The variant is shown by an icon and a tooltip, not only by colour. */
export default function SkillBadge({
  skill,
  variant = "default",
  size = "small",
  sx,
}: SkillBadgeProps) {
  const { color, icon, prefix } = VARIANT_PROPS[variant];

  return (
    <Chip
      size={size}
      variant="outlined"
      color={color}
      icon={icon}
      label={skill}
      title={`${prefix}${skill}`}
      data-variant={variant}
      sx={[{ maxWidth: "100%" }, ...(Array.isArray(sx) ? sx : [sx])]}
    />
  );
}
