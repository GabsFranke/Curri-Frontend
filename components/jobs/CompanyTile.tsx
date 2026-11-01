"use client";

import React from "react";
import { Typography } from "@mui/material";

export interface CompanyTileProps {
  /** The company's name; its first letter is drawn. */
  name: string;
  /** The tile's width and height in px. */
  size?: number;
}

/**
 * The company's first letter on a small square tile (22px, `size` for others),
 * as the prototype's cards and rows draw it. The only company mark: it is
 * decorative, so the company's name is always written beside it.
 */
export default function CompanyTile({ name, size = 22 }: CompanyTileProps) {
  const letter = Array.from(name.trim())[0]?.toLocaleUpperCase() ?? "";
  return (
    <Typography
      variant="monogram"
      component="span"
      aria-hidden
      sx={(theme) => ({
        width: size,
        height: size,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        borderRadius: `${theme.tokens.radius.sm}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.alternate",
        color: "text.primary",
      })}
    >
      {letter}
    </Typography>
  );
}
