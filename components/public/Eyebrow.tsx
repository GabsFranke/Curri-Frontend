"use client";

import type { ReactNode } from "react";
import Typography from "@mui/material/Typography";

export interface EyebrowProps {
  children: ReactNode;
}

/** The small mono label above a title, in the accent. */
export default function Eyebrow({ children }: EyebrowProps) {
  return (
    <Typography
      variant="overline"
      component="span"
      sx={(theme) => ({
        display: "block",
        fontFamily: theme.tokens.font.mono,
        fontWeight: 500,
        letterSpacing: "0.13em",
        lineHeight: 1,
        color: "primary.text",
      })}
    >
      {children}
    </Typography>
  );
}
